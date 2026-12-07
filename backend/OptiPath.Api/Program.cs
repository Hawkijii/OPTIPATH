using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using OptiPath.Api.Data;
using OptiPath.Api.Endpoints;
using OptiPath.Api.Services;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("OptiPathDb");
if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException("SQL Server connection string is missing. Set ConnectionStrings:OptiPathDb using dotnet user-secrets. See docs/SQL-SERVER-SETUP.md.");

var jwtSigningKey = builder.Configuration["Jwt:SigningKey"];
if (string.IsNullOrWhiteSpace(jwtSigningKey) || Encoding.UTF8.GetByteCount(jwtSigningKey) < 32)
    throw new InvalidOperationException("JWT signing key is missing or shorter than 32 bytes. Set Jwt:SigningKey using dotnet user-secrets. Never commit the key.");

var issuer = builder.Configuration["Jwt:Issuer"] ?? "OptiPath.Api";
var audience = builder.Configuration["Jwt:Audience"] ?? "OptiPath.React";
var origins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? ["http://localhost:5173"];

builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));
builder.Services.AddSingleton<TokenService>();
builder.Services.AddHttpClient<ResendEmailService>(client => client.Timeout = TimeSpan.FromSeconds(15));
builder.Services.AddHttpClient<AiFoodScanner>(client => client.Timeout = TimeSpan.FromSeconds(45));
builder.Services.AddHttpClient<RapidFoodNutritionService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(20);
    client.DefaultRequestHeaders.Add("Accept", "application/json");
});
builder.Services.AddCors(options => options.AddPolicy("OptiPathFrontend", policy =>
    policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, ct) =>
    {
        context.HttpContext.Response.StatusCode  = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/problem+json";
        await context.HttpContext.Response.WriteAsync(
            """{"status":429,"title":"Too many requests","detail":"You have made too many requests in a short time. Wait a moment and try again."}""",
            ct);
    };
    options.AddPolicy("SensitiveAuth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(5), QueueLimit = 0, AutoReplenishment = true }));
    options.AddPolicy("FoodLookup", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1), QueueLimit = 0, AutoReplenishment = true }));
    options.AddPolicy("MealScan", context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirstValue("sub") ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(10), QueueLimit = 0, AutoReplenishment = true }));
});

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = issuer,
        ValidateAudience = true, ValidAudience = audience,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSigningKey)),
        ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30),
        NameClaimType = ClaimTypes.Name
    };
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var principal = context.Principal;
            if (!int.TryParse(principal?.FindFirst("sub")?.Value, out var userId) ||
                !int.TryParse(principal?.FindFirst("ver")?.Value, out var version))
            { context.Fail("The access token is missing required account claims."); return; }
            var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var account = await db.UserAccounts.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => new { x.IsActive, x.TokenVersion }).SingleOrDefaultAsync(context.HttpContext.RequestAborted);
            if (account is null || !account.IsActive || account.TokenVersion != version)
                context.Fail("This session is no longer valid. Please sign in again.");
        }
    };
});
builder.Services.AddAuthorization();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "OptiPath API", Version = "v1", Description = "User-only calorie and nutrition tracking API." });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization", Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT",
        In = ParameterLocation.Header, Description = "Paste the JWT access token. Do not include the word Bearer."
    });
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, Array.Empty<string>() }
    });
});

var app = builder.Build();

// Food catalogue seeder runs on first deployment only.
// Since the PhilFCT catalogue was already seeded via the SQL scripts in /database,
// the seeder is intentionally skipped at runtime to avoid startup delays.
// To re-seed on a fresh database, run: database/02-philfct-insert.sql via sqlcmd.

app.UseHttpsRedirection();
app.UseRouting();
app.UseCors("OptiPathFrontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options => { options.SwaggerEndpoint("/swagger/v1/swagger.json", "OptiPath API v1"); options.RoutePrefix = "swagger"; });
}

var api = app.MapGroup("/api");
api.MapGet("/health", async (AppDbContext db, CancellationToken ct) =>
{
    try
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(8));
        db.Database.SetCommandTimeout(TimeSpan.FromSeconds(5));
        await db.Database.ExecuteSqlRawAsync("SELECT 1", timeout.Token);
        return Results.Ok(new { status = "healthy", database = "connected", utc = DateTime.UtcNow });
    }
    catch (Exception) when (!ct.IsCancellationRequested)
    {
        return Results.Json(new { status = "degraded", database = "unavailable" }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }
}).AllowAnonymous().WithTags("System");

api.MapAuthEndpoints();
api.MapMemberEndpoints();
api.MapNutritionEndpoints();
api.MapScanEndpoints();

app.Run();

public partial class Program { }
