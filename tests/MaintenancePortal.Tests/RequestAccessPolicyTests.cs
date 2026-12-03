using MaintenancePortal.Core.Authorization;
using MaintenancePortal.Core.Entities;
using Xunit;

namespace MaintenancePortal.Tests;

/// <summary>
/// Tests for the temporal authorization rule (the project's hardest problem).
/// Each test builds a tiny in-memory object graph - no database or HTTP.
///
/// Story used throughout: Unit 2B belongs to a landlord's property.
/// Alice lived there Jan-Jun 2026 and filed a request; Bob moved in Jul 2026.
/// </summary>
public class RequestAccessPolicyTests
{
    private static readonly Guid LandlordId = Guid.NewGuid();
    private static readonly Guid OtherLandlordId = Guid.NewGuid();
    private static readonly Guid AliceId = Guid.NewGuid();
    private static readonly Guid BobId = Guid.NewGuid();

    private static readonly DateOnly AliceMoveIn = new(2026, 1, 1);
    private static readonly DateOnly AliceMoveOut = new(2026, 7, 1);
    private static readonly DateOnly BobMoveIn = new(2026, 7, 1);

    // Builds a request filed under the given tenant's occupancy of Unit 2B.
    private static MaintenanceRequest RequestFor(
        Guid tenantId, DateOnly moveIn, DateOnly? moveOut, Guid? landlordId = null)
    {
        var property = new Property { Id = Guid.NewGuid(), LandlordId = landlordId ?? LandlordId, Name = "15 Main Street" };
        var unit = new Unit { Id = Guid.NewGuid(), PropertyId = property.Id, Property = property, UnitLabel = "2B" };
        var assignment = new TenantAssignment
        {
            Id = Guid.NewGuid(), TenantId = tenantId, UnitId = unit.Id, Unit = unit,
            MoveInDate = moveIn, MoveOutDate = moveOut
        };
        return new MaintenanceRequest { Id = Guid.NewGuid(), TenantAssignmentId = assignment.Id, TenantAssignment = assignment };
    }

    private static MaintenanceRequest AlicesRequest() => RequestFor(AliceId, AliceMoveIn, AliceMoveOut);

    // ---- The headline scenario ----

    [Fact]
    public void NewTenant_Bob_cannot_see_previous_tenant_Alices_request()
    {
        var today = new DateOnly(2026, 9, 1); // Bob has lived there since July
        Assert.False(RequestAccessPolicy.CanAccess(AlicesRequest(), BobId, isLandlord: false, today));
    }

    [Fact]
    public void Moved_out_tenant_Alice_loses_access_to_her_own_old_request()
    {
        var today = new DateOnly(2026, 9, 1);
        Assert.False(RequestAccessPolicy.CanAccess(AlicesRequest(), AliceId, isLandlord: false, today));
    }

    [Fact]
    public void Landlord_keeps_full_access_to_a_request_from_a_former_tenant()
    {
        var today = new DateOnly(2026, 9, 1);
        Assert.True(RequestAccessPolicy.CanAccess(AlicesRequest(), LandlordId, isLandlord: true, today));
    }

    [Fact]
    public void Tenant_can_access_their_own_request_while_the_occupancy_is_active()
    {
        var today = new DateOnly(2026, 3, 15); // Alice is mid-tenancy
        Assert.True(RequestAccessPolicy.CanAccess(AlicesRequest(), AliceId, isLandlord: false, today));
    }

    // ---- Date boundaries (where off-by-one bugs hide) ----

    [Fact]
    public void Access_starts_on_the_move_in_date()
    {
        var request = AlicesRequest();
        Assert.False(RequestAccessPolicy.CanAccess(request, AliceId, false, AliceMoveIn.AddDays(-1)));
        Assert.True(RequestAccessPolicy.CanAccess(request, AliceId, false, AliceMoveIn));
    }

    [Fact]
    public void Access_ends_on_the_move_out_date_itself()
    {
        // MoveOutDate is exclusive: on that day the tenant is already out.
        var request = AlicesRequest();
        Assert.True(RequestAccessPolicy.CanAccess(request, AliceId, false, AliceMoveOut.AddDays(-1)));
        Assert.False(RequestAccessPolicy.CanAccess(request, AliceId, false, AliceMoveOut));
    }

    [Fact]
    public void Open_ended_occupancy_stays_active()
    {
        var request = RequestFor(BobId, BobMoveIn, moveOut: null);
        Assert.True(RequestAccessPolicy.CanAccess(request, BobId, false, new DateOnly(2030, 1, 1)));
    }

    // ---- Landlord isolation ----

    [Fact]
    public void A_different_landlord_cannot_access_the_request()
    {
        var today = new DateOnly(2026, 3, 15);
        Assert.False(RequestAccessPolicy.CanAccess(AlicesRequest(), OtherLandlordId, isLandlord: true, today));
    }

    [Fact]
    public void An_unrelated_tenant_cannot_access_the_request()
    {
        var today = new DateOnly(2026, 3, 15);
        Assert.False(RequestAccessPolicy.CanAccess(AlicesRequest(), Guid.NewGuid(), isLandlord: false, today));
    }

    // ---- Fail closed when data is missing ----

    [Fact]
    public void Request_without_a_loaded_assignment_is_denied_for_everyone()
    {
        var request = new MaintenanceRequest { Id = Guid.NewGuid() };
        var today = new DateOnly(2026, 3, 15);
        Assert.False(RequestAccessPolicy.CanAccess(request, AliceId, false, today));
        Assert.False(RequestAccessPolicy.CanAccess(request, LandlordId, true, today));
    }

    [Fact]
    public void Landlord_is_denied_when_the_unit_or_property_was_not_loaded()
    {
        var request = AlicesRequest();
        request.TenantAssignment!.Unit!.Property = null; // simulates a missing .Include()
        Assert.False(RequestAccessPolicy.CanAccess(request, LandlordId, true, new DateOnly(2026, 3, 15)));
    }
}
