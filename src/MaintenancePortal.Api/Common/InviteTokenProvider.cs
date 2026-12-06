using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace MaintenancePortal.Api.Common;

/// <summary>Names used when creating and checking tenant-invitation tokens.</summary>
public static class InviteTokens
{
	public const string ProviderName = "InviteToken";
	public const string Purpose = "TenantInvite";
}

/// <summary>
/// Separate options class so invitations can have their own lifespan (7 days)
/// without lengthening password-reset links (1 hour). Identity's built-in
/// token provider reads ONE shared options object, so a second provider with
/// its own options type is the standard way to get two lifespans.
/// </summary>
public class InviteTokenProviderOptions : DataProtectionTokenProviderOptions
{
}

public class InviteTokenProvider<TUser> : DataProtectorTokenProvider<TUser> where TUser : class
{
	public InviteTokenProvider(
		IDataProtectionProvider dataProtectionProvider,
		IOptions<InviteTokenProviderOptions> options,
		ILogger<DataProtectorTokenProvider<TUser>> logger)
		: base(dataProtectionProvider, options, logger)
	{
	}
}
