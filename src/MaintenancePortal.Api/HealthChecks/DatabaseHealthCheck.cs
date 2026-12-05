using MaintenancePortal.Infrastructure.Data;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace MaintenancePortal.Api.HealthChecks;

/// <summary>
/// Readiness check: can the API actually reach its database right now?
/// Deliberately returns no exception details to callers - /health/ready is
/// public, so error text must not leak connection information.
/// </summary>
public class DatabaseHealthCheck(AppDbContext db) : IHealthCheck
{
	public async Task<HealthCheckResult> CheckHealthAsync(
		HealthCheckContext context, CancellationToken cancellationToken = default)
	{
		try
		{
			return await db.Database.CanConnectAsync(cancellationToken)
				? HealthCheckResult.Healthy()
				: HealthCheckResult.Unhealthy("Database is unreachable.");
		}
		catch (Exception ex)
		{
			return HealthCheckResult.Unhealthy("Database check failed.", ex);
		}
	}
}
