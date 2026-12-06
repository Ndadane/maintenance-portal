using System.ComponentModel.DataAnnotations;

namespace MaintenancePortal.Api.Contracts.TenantAssignments;

public class AssignTenantRequest
{
	[Required, EmailAddress]
	public string TenantEmail { get; set; } = string.Empty;

	[Required]
	public DateOnly MoveInDate { get; set; }

	/// <summary>Leave null for an open-ended (current) occupancy.</summary>
	public DateOnly? MoveOutDate { get; set; }
}

public class TenantAssignmentResponse
{
	public Guid Id { get; set; }
	public Guid UnitId { get; set; }
	public Guid TenantId { get; set; }
	public string TenantEmail { get; set; } = string.Empty;
	public DateOnly MoveInDate { get; set; }
	public DateOnly? MoveOutDate { get; set; }

	/// <summary>True if no account existed for this email and one was created automatically.</summary>
	public bool TenantWasAutoCreated { get; set; }

	/// <summary>
	/// True when an email (an invitation for a new account, or a notice for an
	/// existing one) was queued for the tenant. Delivery is asynchronous, so
	/// this means "queued", not "delivered". No password is ever returned: new
	/// tenants set their own through the emailed link.
	/// </summary>
	public bool EmailQueued { get; set; }
}

public class EndAssignmentRequest
{
	[Required]
	public DateOnly MoveOutDate { get; set; }
}
