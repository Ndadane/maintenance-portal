using MaintenancePortal.Api.Common;
using Xunit;

namespace MaintenancePortal.Tests;

/// <summary>
/// Identity's reset tokens contain characters (+ / =) that break inside URLs.
/// These tests make sure the token survives the trip: encoded into the emailed
/// link, then decoded when the user comes back.
/// </summary>
public class PasswordResetLinksTests
{
	// Shaped like a real Identity token: long, with +, / and = characters.
	private const string RealisticToken = "CfDJ8N+abc/DEF0123456789+xyz/QWERTY==";

	[Fact]
	public void Token_round_trips_through_the_link()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "user@example.com", RealisticToken);
		var encoded = link[(link.IndexOf("token=", StringComparison.Ordinal) + "token=".Length)..];

		Assert.True(PasswordResetLinks.TryDecodeToken(encoded, out var decoded));
		Assert.Equal(RealisticToken, decoded);
	}

	[Fact]
	public void Encoded_token_contains_no_url_unsafe_characters()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "user@example.com", RealisticToken);
		var encoded = link[(link.IndexOf("token=", StringComparison.Ordinal) + "token=".Length)..];

		Assert.DoesNotContain('+', encoded);
		Assert.DoesNotContain('/', encoded);
		Assert.DoesNotContain('=', encoded);
	}

	[Fact]
	public void Email_is_url_escaped_so_a_plus_sign_is_not_read_as_a_space()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "a+b@example.com", "token");

		Assert.Contains("email=a%2Bb%40example.com", link);
	}

	[Fact]
	public void Link_points_at_the_frontend_reset_page()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "user@example.com", "token");

		Assert.StartsWith("https://app.example.com/reset-password?email=", link);
	}

	[Fact]
	public void Invitation_links_are_marked_so_the_page_can_welcome_a_new_tenant()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "user@example.com", "token", invite: true);

		Assert.Contains("&invite=1&token=", link);
	}

	[Fact]
	public void Normal_reset_links_are_not_marked_as_invitations()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "user@example.com", "token");

		Assert.DoesNotContain("invite", link);
	}

	[Fact]
	public void Invitation_token_still_round_trips_with_the_flag_present()
	{
		var link = PasswordResetLinks.Build("https://app.example.com", "user@example.com", RealisticToken, invite: true);
		var encoded = link[(link.IndexOf("token=", StringComparison.Ordinal) + "token=".Length)..];

		Assert.True(PasswordResetLinks.TryDecodeToken(encoded, out var decoded));
		Assert.Equal(RealisticToken, decoded);
	}

	[Fact]
	public void A_trailing_slash_on_the_base_url_does_not_double_up()
	{
		var link = PasswordResetLinks.Build("https://app.example.com/", "user@example.com", "token");

		Assert.StartsWith("https://app.example.com/reset-password?", link);
	}

	[Theory]
	[InlineData(null)]
	[InlineData("")]
	[InlineData("   ")]
	[InlineData("!!!not-base64!!!")]
	[InlineData("a")] // impossible Base64 length
	public void Garbage_tokens_are_rejected_without_throwing(string? garbage)
	{
		Assert.False(PasswordResetLinks.TryDecodeToken(garbage, out var token));
		Assert.Equal(string.Empty, token);
	}
}
