using MaintenancePortal.Core.Security;
using Xunit;

namespace MaintenancePortal.Tests;

public class ActionThrottleTests
{
	// A clock the test controls, so we can "wait an hour" instantly.
	private sealed class ManualTimeProvider : TimeProvider
	{
		private DateTimeOffset _now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
		public override DateTimeOffset GetUtcNow() => _now;
		public void Advance(TimeSpan by) => _now += by;
	}

	private static (ActionThrottle throttle, ManualTimeProvider clock) Make(int max = 3)
	{
		var clock = new ManualTimeProvider();
		return (new ActionThrottle(max, TimeSpan.FromHours(1), clock), clock);
	}

	[Fact]
	public void Allows_attempts_up_to_the_limit_then_blocks()
	{
		var (throttle, _) = Make(3);

		Assert.True(throttle.TryAcquire("a@example.com"));
		Assert.True(throttle.TryAcquire("a@example.com"));
		Assert.True(throttle.TryAcquire("a@example.com"));
		Assert.False(throttle.TryAcquire("a@example.com"));
	}

	[Fact]
	public void Different_keys_do_not_affect_each_other()
	{
		var (throttle, _) = Make(1);

		Assert.True(throttle.TryAcquire("a@example.com"));
		Assert.False(throttle.TryAcquire("a@example.com"));
		Assert.True(throttle.TryAcquire("b@example.com"));
	}

	[Fact]
	public void Keys_are_case_insensitive()
	{
		var (throttle, _) = Make(1);

		Assert.True(throttle.TryAcquire("Alice@Example.com"));
		Assert.False(throttle.TryAcquire("alice@example.COM"));
	}

	[Fact]
	public void Allows_again_once_the_window_has_passed()
	{
		var (throttle, clock) = Make(1);

		Assert.True(throttle.TryAcquire("a@example.com"));
		Assert.False(throttle.TryAcquire("a@example.com"));

		clock.Advance(TimeSpan.FromHours(1));

		Assert.True(throttle.TryAcquire("a@example.com"));
	}

	[Fact]
	public void The_window_slides_old_attempts_expire_one_by_one()
	{
		var (throttle, clock) = Make(2);

		Assert.True(throttle.TryAcquire("a@example.com"));   // t = 0
		clock.Advance(TimeSpan.FromMinutes(40));
		Assert.True(throttle.TryAcquire("a@example.com"));   // t = 40
		Assert.False(throttle.TryAcquire("a@example.com"));  // full

		clock.Advance(TimeSpan.FromMinutes(21));             // t = 61: first one expired, second hasn't
		Assert.True(throttle.TryAcquire("a@example.com"));
		Assert.False(throttle.TryAcquire("a@example.com"));
	}

	[Fact]
	public void Blocked_attempts_do_not_extend_the_block()
	{
		var (throttle, clock) = Make(1);

		Assert.True(throttle.TryAcquire("a@example.com"));
		clock.Advance(TimeSpan.FromMinutes(30));
		Assert.False(throttle.TryAcquire("a@example.com"));  // rejected, must NOT be recorded
		clock.Advance(TimeSpan.FromMinutes(30));              // an hour since the one real attempt

		Assert.True(throttle.TryAcquire("a@example.com"));
	}
}
