using System.ComponentModel.DataAnnotations;

namespace MaintenancePortal.Api.Contracts.Auth;

public class ForgotPasswordRequest
{
	[Required, EmailAddress]
	public string Email { get; set; } = string.Empty;
}

public class ResetPasswordRequest
{
	[Required, EmailAddress]
	public string Email { get; set; } = string.Empty;

	/// <summary>The Base64Url-encoded token from the emailed link.</summary>
	[Required]
	public string Token { get; set; } = string.Empty;

	[Required, MinLength(8)]
	public string NewPassword { get; set; } = string.Empty;
}

public class ChangePasswordRequest
{
	[Required]
	public string CurrentPassword { get; set; } = string.Empty;

	[Required, MinLength(8)]
	public string NewPassword { get; set; } = string.Empty;
}
