using MaintenancePortal.Core.Entities;
using Xunit;

namespace MaintenancePortal.Tests;

/// <summary>
/// Tests for the overlap rule used when assigning a tenant to a unit.
/// Existing occupancy in these tests: 1 Jan 2026 (inclusive) to 1 Jul 2026 (exclusive).
/// </summary>
public class TenantAssignmentTests
{
    private static TenantAssignment Existing(DateOnly? moveOut = null) => new()
    {
        MoveInDate = new DateOnly(2026, 1, 1),
        MoveOutDate = moveOut ?? new DateOnly(2026, 7, 1)
    };

    [Fact]
    public void Back_to_back_occupancies_do_not_overlap()
    {
        // Alice leaves 1 Jul, Bob arrives 1 Jul: the normal handover case.
        Assert.False(Existing().OverlapsWith(new DateOnly(2026, 7, 1), null));
    }

    [Fact]
    public void A_range_starting_one_day_before_move_out_overlaps()
    {
        Assert.True(Existing().OverlapsWith(new DateOnly(2026, 6, 30), null));
    }

    [Fact]
    public void A_range_fully_inside_an_existing_one_overlaps()
    {
        Assert.True(Existing().OverlapsWith(new DateOnly(2026, 3, 1), new DateOnly(2026, 4, 1)));
    }

    [Fact]
    public void A_range_entirely_before_the_existing_one_does_not_overlap()
    {
        Assert.False(Existing().OverlapsWith(new DateOnly(2025, 1, 1), new DateOnly(2026, 1, 1)));
    }

    [Fact]
    public void An_open_ended_existing_occupancy_blocks_any_later_start()
    {
        var current = new TenantAssignment { MoveInDate = new DateOnly(2026, 7, 1), MoveOutDate = null };
        Assert.True(current.OverlapsWith(new DateOnly(2030, 1, 1), null));
    }

    [Theory]
    [InlineData(2026, 1, 1, true)]   // move-in day itself: active
    [InlineData(2025, 12, 31, false)] // day before move-in
    [InlineData(2026, 6, 30, true)]  // last day inside
    [InlineData(2026, 7, 1, false)]  // move-out day: already out
    public void IsActiveAsOf_respects_both_boundaries(int y, int m, int d, bool expected)
    {
        Assert.Equal(expected, Existing().IsActiveAsOf(new DateOnly(y, m, d)));
    }
}
