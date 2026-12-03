using MaintenancePortal.Core.Entities;

namespace MaintenancePortal.Core.Authorization;

/// <summary>
/// The single rule for "may this user see/act on this maintenance request?".
/// Pure logic with no database, HTTP or clock access: today's date is passed
/// in, which is what makes the rule easy to test at its date boundaries.
///
/// Expects request.TenantAssignment.Unit.Property to be loaded (Include).
/// If any link in that chain is missing, access is denied (fail closed).
/// </summary>
public static class RequestAccessPolicy
{
    public static bool CanAccess(MaintenanceRequest request, Guid userId, bool isLandlord, DateOnly today)
    {
        var assignment = request.TenantAssignment;
        if (assignment is null)
        {
            return false;
        }

        if (isLandlord)
        {
            // Landlords: permanent access to everything under properties they
            // own. No date condition - they keep the full history.
            return assignment.Unit?.Property?.LandlordId == userId;
        }

        // Tenants: must own THIS request's assignment AND that occupancy must
        // be active today. A moved-out tenant loses access to their own old
        // requests, and a new tenant never inherits the previous tenant's.
        return assignment.TenantId == userId && assignment.IsActiveAsOf(today);
    }
}
