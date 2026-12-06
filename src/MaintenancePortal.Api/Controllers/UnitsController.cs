using MaintenancePortal.Api.Common;
using MaintenancePortal.Api.Contracts.TenantAssignments;
using MaintenancePortal.Api.Contracts.Units;
using MaintenancePortal.Core.Abstractions;
using MaintenancePortal.Core.Constants;
using MaintenancePortal.Core.Entities;
using MaintenancePortal.Infrastructure.Data;
using MaintenancePortal.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Globalization;

namespace MaintenancePortal.Api.Controllers;

[ApiController]
[Route("api")]
[Authorize(Roles = Roles.Landlord)]
public class UnitsController : ControllerBase
{
	private readonly AppDbContext _db;
	private readonly UserManager<ApplicationUser> _userManager;
	private readonly IEmailQueue _emailQueue;
	private readonly IConfiguration _configuration;

	public UnitsController(
		AppDbContext db,
		UserManager<ApplicationUser> userManager,
		IEmailQueue emailQueue,
		IConfiguration configuration)
	{
		_db = db;
		_userManager = userManager;
		_emailQueue = emailQueue;
		_configuration = configuration;
	}

	[HttpPost("properties/{propertyId:guid}/units")]
	public async Task<ActionResult<UnitResponse>> CreateUnit(Guid propertyId, CreateUnitRequest request)
	{
		var landlordId = User.GetUserId();

		var property = await _db.Properties.FirstOrDefaultAsync(p => p.Id == propertyId);

		// 404 rather than 403 for a property that exists but isn't theirs -
		// matches the project's stated preference to avoid resource-ID
		// enumeration (see handoff doc section 33).
		if (property is null || property.LandlordId != landlordId)
		{
			return NotFound();
		}

		var unit = new Unit
		{
			Id = Guid.NewGuid(),
			PropertyId = propertyId,
			UnitLabel = request.UnitLabel
		};

		_db.Units.Add(unit);
		await _db.SaveChangesAsync();

		return StatusCode(StatusCodes.Status201Created, ToResponse(unit));
	}

	// Not explicitly listed in the original endpoint spec, but "CRUD" implies
	// read too, and the frontend will need a way to list a property's units.
	// Minor implementation decision - flagging it rather than treating it as
	// silently obvious.
	[HttpGet("properties/{propertyId:guid}/units")]
	public async Task<ActionResult<List<UnitResponse>>> GetUnits(Guid propertyId)
	{
		var landlordId = User.GetUserId();

		var property = await _db.Properties.FirstOrDefaultAsync(p => p.Id == propertyId);
		if (property is null || property.LandlordId != landlordId)
		{
			return NotFound();
		}

		var units = await _db.Units
			.Where(u => u.PropertyId == propertyId)
			.OrderBy(u => u.UnitLabel)
			.ToListAsync();

		return Ok(units.Select(ToResponse));
	}

	[HttpPost("units/{unitId:guid}/tenants")]
	public async Task<ActionResult<TenantAssignmentResponse>> AssignTenant(Guid unitId, AssignTenantRequest request)
	{
		var landlordId = User.GetUserId();

		var unit = await _db.Units
			.Include(u => u.Property)
			.FirstOrDefaultAsync(u => u.Id == unitId);

		if (unit is null || unit.Property is null || unit.Property.LandlordId != landlordId)
		{
			return NotFound();
		}

		if (request.MoveOutDate is not null && request.MoveOutDate <= request.MoveInDate)
		{
			return BadRequest("MoveOutDate must be after MoveInDate.");
		}

		// Application-level overlap check (see handoff doc section 16) -
		// no database-level constraint yet, that's a documented future
		// enhancement.
		var existingAssignments = await _db.TenantAssignments
			.Where(a => a.UnitId == unitId)
			.ToListAsync();

		if (existingAssignments.Any(a => a.OverlapsWith(request.MoveInDate, request.MoveOutDate)))
		{
			return Conflict("This date range overlaps an existing tenant assignment for this unit.");
		}

		var tenantUser = await _userManager.FindByEmailAsync(request.TenantEmail);
		var tenantWasAutoCreated = false;

		if (tenantUser is null)
		{
			// Decision: auto-create the Tenant account with NO password at
			// all, rather than rejecting the assignment. The tenant chooses
			// their own through the invitation email sent below, so no
			// password ever exists for a landlord (or anyone) to see or relay.
			tenantUser = new ApplicationUser
			{
				UserName = request.TenantEmail,
				Email = request.TenantEmail,
				FullName = request.TenantEmail // placeholder
			};

			var createResult = await _userManager.CreateAsync(tenantUser);
			if (!createResult.Succeeded)
			{
				return BadRequest(createResult.Errors.Select(e => e.Description));
			}

			await _userManager.AddToRoleAsync(tenantUser, Roles.Tenant);
			tenantWasAutoCreated = true;
		}
		else
		{
			var roles = await _userManager.GetRolesAsync(tenantUser);
			if (!roles.Contains(Roles.Tenant))
			{
				return BadRequest("This email belongs to an existing account that is not a Tenant.");
			}
		}

		var assignment = new TenantAssignment
		{
			Id = Guid.NewGuid(),
			TenantId = tenantUser.Id,
			UnitId = unitId,
			MoveInDate = request.MoveInDate,
			MoveOutDate = request.MoveOutDate
		};

		_db.TenantAssignments.Add(assignment);
		await _db.SaveChangesAsync();

		// Queued only after the assignment is safely saved. Like the status
		// emails, this is fire-and-forget: the response doesn't wait for it.
		await QueueTenantEmailAsync(tenantUser, unit, assignment, tenantWasAutoCreated);

		return StatusCode(StatusCodes.Status201Created, new TenantAssignmentResponse
		{
			Id = assignment.Id,
			UnitId = unitId,
			TenantId = tenantUser.Id,
			TenantEmail = request.TenantEmail,
			MoveInDate = assignment.MoveInDate,
			MoveOutDate = assignment.MoveOutDate,
			TenantWasAutoCreated = tenantWasAutoCreated,
			EmailQueued = true
		});
	}

	[HttpPatch("tenant-assignments/{assignmentId:guid}/move-out")]
	public async Task<ActionResult<TenantAssignmentResponse>> EndAssignment(Guid assignmentId, EndAssignmentRequest request)
	{
		var landlordId = User.GetUserId();

		var assignment = await _db.TenantAssignments
			.Include(a => a.Unit)
			.ThenInclude(u => u!.Property)
			.FirstOrDefaultAsync(a => a.Id == assignmentId);

		if (assignment?.Unit?.Property is null || assignment.Unit.Property.LandlordId != landlordId)
		{
			return NotFound();
		}

		if (request.MoveOutDate <= assignment.MoveInDate)
		{
			return BadRequest("MoveOutDate must be after MoveInDate.");
		}

		assignment.MoveOutDate = request.MoveOutDate;
		await _db.SaveChangesAsync();

		var tenant = await _userManager.FindByIdAsync(assignment.TenantId.ToString());

		return Ok(new TenantAssignmentResponse
		{
			Id = assignment.Id,
			UnitId = assignment.UnitId,
			TenantId = assignment.TenantId,
			TenantEmail = tenant?.Email ?? string.Empty,
			MoveInDate = assignment.MoveInDate,
			MoveOutDate = assignment.MoveOutDate
		});
	}

	private async Task QueueTenantEmailAsync(
		ApplicationUser tenant, Unit unit, TenantAssignment assignment, bool isNewAccount)
	{
		var landlord = await _userManager.FindByIdAsync(User.GetUserId().ToString());
		var landlordName = string.IsNullOrWhiteSpace(landlord?.FullName) ? "Your landlord" : landlord.FullName;
		var baseUrl = (_configuration["Frontend:BaseUrl"] ?? "http://localhost:5173").TrimEnd('/');
		var where = $"{unit.Property!.Name}, unit {unit.UnitLabel}";
		var moveIn = assignment.MoveInDate.ToString("d MMMM yyyy", CultureInfo.InvariantCulture);

		if (isNewAccount)
		{
			var token = await _userManager.GenerateUserTokenAsync(tenant, InviteTokens.ProviderName, InviteTokens.Purpose);
			var link = PasswordResetLinks.Build(baseUrl, tenant.Email!, token, invite: true);

			await _emailQueue.EnqueueAsync(new EmailMessage(
				tenant.Email!,
				"You've been invited to the Maintenance Portal",
				$"Hi,\n\n{landlordName} has added you as a tenant at {where}, starting {moveIn}.\n\n" +
				"Open this link to set your password and activate your account (it works once and is valid for 7 days):\n\n" +
				$"{link}\n\n" +
				"Once you're in, you can report maintenance problems with photos and follow their progress.\n\n" +
				$"If the link has expired, request a fresh one here: {baseUrl}/forgot-password\n\n" +
				"- Maintenance Portal"));
		}
		else
		{
			await _emailQueue.EnqueueAsync(new EmailMessage(
				tenant.Email!,
				"You've been added to a unit on the Maintenance Portal",
				$"Hi {tenant.FullName},\n\n{landlordName} has added you as a tenant at {where}, starting {moveIn}.\n\n" +
				$"Log in here to report and track maintenance requests: {baseUrl}/login\n\n" +
				"- Maintenance Portal"));
		}
	}

	private static UnitResponse ToResponse(Unit u) => new()
	{
		Id = u.Id,
		PropertyId = u.PropertyId,
		UnitLabel = u.UnitLabel
	};
}