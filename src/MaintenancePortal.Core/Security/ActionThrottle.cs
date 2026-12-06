using System.Collections.Concurrent;

namespace MaintenancePortal.Core.Security;

/// <summary>
/// "At most N of something per key within a sliding time window", held in
/// memory. Used to stop one email address from being flooded with
/// password-reset emails. A pure class: the clock is injected (TimeProvider)
/// so tests can move time forward instead of waiting.
///
/// Limitation: state lives in this process, so it resets on restart and isn't
/// shared between multiple servers. Fine for a single instance; a multi-server
/// deployment would need a shared store (e.g. the database or Redis).
/// </summary>
public class ActionThrottle
{
	private readonly int _maxPerWindow;
	private readonly TimeSpan _window;
	private readonly TimeProvider _time;
	private readonly ConcurrentDictionary<string, Queue<DateTimeOffset>> _hits = new();

	public ActionThrottle(int maxPerWindow, TimeSpan window, TimeProvider time)
	{
		_maxPerWindow = maxPerWindow;
		_window = window;
		_time = time;
	}

	/// <summary>Records an attempt and returns true if it is allowed; false if the limit is reached.</summary>
	public bool TryAcquire(string key)
	{
		var now = _time.GetUtcNow();
		var hits = _hits.GetOrAdd(key.ToLowerInvariant(), _ => new Queue<DateTimeOffset>());

		lock (hits)
		{
			// Forget attempts that have slid out of the window.
			while (hits.Count > 0 && now - hits.Peek() >= _window)
			{
				hits.Dequeue();
			}

			if (hits.Count >= _maxPerWindow)
			{
				return false;
			}

			hits.Enqueue(now);
			return true;
		}
	}
}
