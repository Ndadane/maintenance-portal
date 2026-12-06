using MaintenancePortal.Api.Common;
using MaintenancePortal.Api.Contracts.Auth;
using MaintenancePortal.Core.Security;
using MaintenancePortal.Core.Abstractions;
using MaintenancePortal.Core.Constants;
using MaintenancePortal.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace MaintenancePortal.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly ITokenService _tokenService;
    private readonly IEmailQueue _emailQueue;
    private readonly IConfiguration _configuration;
    private readonly ActionThrottle _throttle;

    private const string InvalidLogin =
        "Invalid email or password. After several failed attempts an account is temporarily locked.";

    private static readonly string[] AllowedRoles = [Roles.Landlord, Roles.Tenant];

    public AuthController(
        UserManager<ApplicationUser> userManager,
        ITokenService tokenService,
        IEmailQueue emailQueue,
        IConfiguration configuration,
        ActionThrottle throttle)
    {
        _userManager = userManager;
        _tokenService = tokenService;
        _emailQueue = emailQueue;
        _configuration = configuration;
        _throttle = throttle;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        if (!AllowedRoles.Contains(request.Role))
        {
            return BadRequest($"Role must be one of: {string.Join(", ", AllowedRoles)}");
        }

        var existing = await _userManager.FindByEmailAsync(request.Email);
        if (existing is not null)
        {
            return Conflict("An account with this email already exists.");
        }

        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            FullName = request.FullName
        };

        // UserManager handles password hashing via Identity - we never touch
        // password hashes directly.
        var createResult = await _userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            return BadRequest(createResult.Errors.Select(e => e.Description));
        }

        await _userManager.AddToRoleAsync(user, request.Role);

        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.GenerateToken(user.Id, user.Email!, roles);

        return Ok(new AuthResponse
        {
            Token = token,
            Email = user.Email!,
            FullName = user.FullName,
            Roles = roles
        });
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);

        // Deliberately ONE identical response for "no such user", "wrong
        // password" and "account locked" - nothing here reveals which it was
        // (or that the email has an account at all).
        if (user is null)
        {
            return UnauthorizedMessage(InvalidLogin);
        }

        // While locked, don't even check the password. Otherwise an attacker
        // could keep guessing and a correct guess would still get in.
        if (await _userManager.IsLockedOutAsync(user))
        {
            return UnauthorizedMessage(InvalidLogin);
        }

        if (!await _userManager.CheckPasswordAsync(user, request.Password))
        {
            // Counts the failure; the 5th in a row locks the account.
            await _userManager.AccessFailedAsync(user);
            return UnauthorizedMessage(InvalidLogin);
        }

        // Success: forget earlier failures so they don't pile up over time.
        await _userManager.ResetAccessFailedCountAsync(user);

        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.GenerateToken(user.Id, user.Email!, roles);

        return Ok(new AuthResponse
        {
            Token = token,
            Email = user.Email!,
            FullName = user.FullName,
            Roles = roles
        });
    }

    /// <summary>
    /// Step 1 of a reset: emails a one-time link. The response is ALWAYS the
    /// same whether or not the email is registered, so this endpoint can't be
    /// used to discover which emails have accounts.
    /// </summary>
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        // Over the per-address limit: silently send nothing. The reply below is
        // identical either way, so this reveals nothing to the caller.
        if (user is not null && _throttle.TryAcquire($"reset:{user.Email}"))
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var baseUrl = _configuration["Frontend:BaseUrl"] ?? "http://localhost:5173";
            var link = PasswordResetLinks.Build(baseUrl, user.Email!, token);

            await _emailQueue.EnqueueAsync(new EmailMessage(
                user.Email!,
                "Reset your Maintenance Portal password",
                $"Hi {user.FullName},\n\n" +
                "We received a request to reset your password. Open this link to choose a new one " +
                "(it works once and expires in 1 hour):\n\n" +
                $"{link}\n\n" +
                "If you didn't ask for this, ignore this email - your password won't change.\n\n" +
                "- Maintenance Portal"));
        }

        return Ok(new { message = "If an account with that email exists, we've sent a link to reset the password." });
    }

    /// <summary>Step 2: the link's token + a new password. Identity verifies the token.</summary>
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        const string invalidLink = "This reset link is invalid or has expired. Please request a new one.";

        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null || !PasswordResetLinks.TryDecodeToken(request.Token, out var token))
        {
            return BadRequestMessage(invalidLink);
        }

        var result = await _userManager.ResetPasswordAsync(user, token, request.NewPassword);

        // Invitation links carry a different, longer-lived token (7 days vs 1
        // hour). If the normal check rejected the token, see whether it is a
        // valid invitation token; if so, swap it for a fresh standard reset
        // token internally and finish the same way. Setting the password
        // changes the user's security stamp, which also kills the invitation
        // token - so an invitation link works only once.
        if (!result.Succeeded && HasInvalidToken(result) &&
            await _userManager.VerifyUserTokenAsync(user, InviteTokens.ProviderName, InviteTokens.Purpose, token))
        {
            var standardToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            result = await _userManager.ResetPasswordAsync(user, standardToken, request.NewPassword);
        }

        if (!result.Succeeded)
        {
            // A bad/expired/used token gets the generic message; password-rule
            // failures ("too short" etc.) are safe and useful to show.
            return BadRequestMessage(HasInvalidToken(result)
                ? invalidLink
                : string.Join(" ", result.Errors.Select(e => e.Description)));
        }

        // Proving control of the email (the link) is enough to recover an
        // account that was locked by failed logins.
        await _userManager.SetLockoutEndDateAsync(user, null);
        await _userManager.ResetAccessFailedCountAsync(user);

        return NoContent();
    }

    /// <summary>Logged-in users change their own password; the current one must be supplied.</summary>
    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId().ToString());
        if (user is null)
        {
            return Unauthorized();
        }

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequestMessage(string.Join(" ", result.Errors.Select(e => e.Description)));
        }

        return NoContent();
    }

    private static bool HasInvalidToken(IdentityResult result) =>
        result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.InvalidToken));

    // Same idea for 401s. A plain-string body would reach the frontend wrapped
    // in literal quote marks; a "title" field displays cleanly.
    private ObjectResult UnauthorizedMessage(string message) =>
        Problem(title: message, statusCode: StatusCodes.Status401Unauthorized);

    // Problem(title: ...) puts the text in a "title" field, which is where the
    // frontend's API client looks for the message to display.
    private ObjectResult BadRequestMessage(string message) =>
        Problem(title: message, statusCode: StatusCodes.Status400BadRequest);
}
