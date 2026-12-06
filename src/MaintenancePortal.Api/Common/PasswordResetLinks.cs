using System.Buffers.Text;
using System.Text;

namespace MaintenancePortal.Api.Common;

/// <summary>
/// Builds and reads the link emailed for a password reset.
///
/// Identity's reset tokens contain characters like + / = that break in URLs,
/// so the token is Base64Url-encoded before going into the link and decoded
/// again when it comes back. The email is escaped the normal URL way.
/// </summary>
public static class PasswordResetLinks
{
	public static string Build(string frontendBaseUrl, string email, string token, bool invite = false)
	{
		var encodedToken = Base64Url.EncodeToString(Encoding.UTF8.GetBytes(token));
		// invite=1 lets the page greet a new tenant ("set your password")
		// instead of showing the plain "choose a new password" wording.
		var inviteFlag = invite ? "&invite=1" : string.Empty;
		return $"{frontendBaseUrl.TrimEnd('/')}/reset-password" +
			   $"?email={Uri.EscapeDataString(email)}{inviteFlag}&token={encodedToken}";
	}

	/// <summary>Returns false (instead of throwing) for anything that isn't a valid encoded token.</summary>
	public static bool TryDecodeToken(string? encoded, out string token)
	{
		token = string.Empty;
		if (string.IsNullOrWhiteSpace(encoded))
		{
			return false;
		}

		try
		{
			token = Encoding.UTF8.GetString(Base64Url.DecodeFromChars(encoded));
			return token.Length > 0;
		}
		catch (FormatException)
		{
			return false;
		}
	}
}
