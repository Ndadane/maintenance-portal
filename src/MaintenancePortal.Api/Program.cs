using System.Text;
using MaintenancePortal.Infrastructure.Storage;
using MaintenancePortal.Core.Abstractions;
using MaintenancePortal.Core.Constants;
using MaintenancePortal.Infrastructure.Auth;
using MaintenancePortal.Infrastructure.Data;
using MaintenancePortal.Infrastructure.Identity;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using MaintenancePortal.Api.BackgroundServices;
using MaintenancePortal.Api.Common;
using MaintenancePortal.Core.Security;
using MaintenancePortal.Api.HealthChecks;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using MaintenancePortal.Infrastructure.Email;

var builder = WebApplication.CreateBuilder(args);

// ---- EF Core / PostgreSQL ----
builder.Services.AddDbContext<AppDbContext>(options =>
	options.UseNpgsql(
		builder.Configuration.GetConnectionString("Default"),
		npgsqlOptions => npgsqlOptions.EnableRetryOnFailure(
			maxRetryCount: 5,
			maxRetryDelay: TimeSpan.FromSeconds(10),
			errorCodesToAdd: null)));

// ---- ASP.NET Core Identity ----
// AddIdentity (not AddIdentityCore) because we need the full sign-in stack
// (SignInManager, cookie/token integration) plus role management.
builder.Services
	.AddIdentity<ApplicationUser, IdentityRole<Guid>>(options =>
	{
		// Reasonable MVP defaults - tightened later if needed.
		options.Password.RequiredLength = 8;
		options.Password.RequireNonAlphanumeric = false;
		options.User.RequireUniqueEmail = true;

		// Account lockout: 5 wrong passwords locks the account for 15 minutes.
		// This is what stops someone guessing passwords for one account.
		options.Lockout.AllowedForNewUsers = true;
		options.Lockout.MaxFailedAccessAttempts = 5;
		options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
	})
	.AddEntityFrameworkStores<AppDbContext>()
	.AddDefaultTokenProviders()
	.AddTokenProvider<InviteTokenProvider<ApplicationUser>>(InviteTokens.ProviderName);

// Password-reset links stay valid for 1 hour (Identity's default is 1 day).
builder.Services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(1));

// Tenant invitations live longer (7 days): a new tenant may not read their
// email for a while. Own Name so these tokens are also cryptographically
// separate from reset tokens.
builder.Services.Configure<InviteTokenProviderOptions>(o =>
{
	o.Name = "InviteTokenProvider";
	o.TokenLifespan = TimeSpan.FromDays(7);
});

// At most 3 password-reset emails per address per hour, so nobody can flood
// someone else's inbox through the public "forgot password" form.
builder.Services.AddSingleton(new ActionThrottle(3, TimeSpan.FromHours(1), TimeProvider.System));

// ---- JWT settings (Options pattern) ----
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
var jwtSettings = builder.Configuration.GetSection("Jwt").Get<JwtSettings>()
	?? throw new InvalidOperationException("Jwt configuration section is missing.");

// ---- Authentication: JWT Bearer ----
builder.Services
	.AddAuthentication(options =>
	{
		options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
		options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
	})
	.AddJwtBearer(options =>
	{
		options.TokenValidationParameters = new TokenValidationParameters
		{
			ValidateIssuer = true,
			ValidIssuer = jwtSettings.Issuer,

			ValidateAudience = true,
			ValidAudience = jwtSettings.Audience,

			ValidateIssuerSigningKey = true,
			IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.SigningKey)),

			ValidateLifetime = true,
			ClockSkew = TimeSpan.FromMinutes(1)
		};
	});

// Authorization services. Resource-based authorization handlers (for
// per-request checks like "can this tenant see request 123") get registered
// here once implemented in Phase 9 - not part of the initial scaffold.
builder.Services.AddAuthorization();

// ---- App services ----
builder.Services.AddScoped<ITokenService, JwtTokenService>();
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection("Storage"));
builder.Services.AddSingleton<IFileStorageService, S3FileStorageService>();
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection("Email"));
builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
builder.Services.AddSingleton<ChannelEmailQueue>();
builder.Services.AddSingleton<IEmailQueue>(sp => sp.GetRequiredService<ChannelEmailQueue>());
builder.Services.AddHostedService<EmailBackgroundService>();

builder.Services.AddControllers()
	.AddJsonOptions(options =>
		options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
var allowedOrigins = builder.Configuration
	.GetSection("Cors:AllowedOrigins")
	.Get<string[]>() ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
	options.AddPolicy("Frontend", policy => policy
		.WithOrigins(allowedOrigins)
		.AllowAnyHeader()
		.AllowAnyMethod()));

// ---- Health checks ----
// "ready" tag = checks that need the outside world (the database).
builder.Services.AddHealthChecks()
	.AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);

var app = builder.Build();

// ---- Apply pending database migrations on startup (opt-in) ----
// Off by default so running locally never changes a database unexpectedly.
// Enabled in deployment with the env var Database__MigrateOnStartup=true.
// Must run BEFORE role seeding below, which needs the tables to exist.
if (app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
{
	using var migrationScope = app.Services.CreateScope();
	var db = migrationScope.ServiceProvider.GetRequiredService<AppDbContext>();
	await db.Database.MigrateAsync();
}

// ---- Seed the two fixed roles on startup ----
// Landlord/Tenant are a fixed, small set (not user-manageable data), so
// seeding on startup is simpler than a migration-based data seed here.
using (var scope = app.Services.CreateScope())
{
	var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
	foreach (var role in new[] { Roles.Landlord, Roles.Tenant })
	{
		if (!await roleManager.RoleExistsAsync(role))
		{
			await roleManager.CreateAsync(new IdentityRole<Guid>(role));
		}
	}
}

if (app.Environment.IsDevelopment())
{
	app.UseSwagger();
	app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("Frontend");
// Order matters: Authentication must run before Authorization.
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Liveness: "is the process up?" No dependencies checked, so a database blip
// never makes the platform restart a perfectly healthy API.
app.MapHealthChecks("/health", new HealthCheckOptions { Predicate = _ => false });
// Readiness: "can it do real work?" Includes the database check.
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
	Predicate = check => check.Tags.Contains("ready")
});

app.Run();

// Exposed for WebApplicationFactory-based integration tests (Phase 3/11).
public partial class Program { }
