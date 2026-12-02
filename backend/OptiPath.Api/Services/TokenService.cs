using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using OptiPath.Api.Domain;

namespace OptiPath.Api.Services;

public sealed class TokenService(IConfiguration configuration)
{
    public (string Token, DateTime ExpiresAtUtc) Create(UserAccount account, UserProfile? profile)
    {
        var key = configuration["Jwt:SigningKey"] ?? throw new InvalidOperationException("JWT signing key is missing. Configure it with dotnet user-secrets.");
        var issuer = configuration["Jwt:Issuer"] ?? "OptiPath.Api";
        var audience = configuration["Jwt:Audience"] ?? "OptiPath.React";
        var minutes = Math.Clamp(configuration.GetValue<int?>("Jwt:AccessTokenMinutes") ?? 60, 5, 120);
        var expires = DateTime.UtcNow.AddMinutes(minutes);
        var nameParts = (profile?.FullName ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, account.UserId.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new(ClaimTypes.NameIdentifier, account.UserId.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new(ClaimTypes.Email, account.Email),
            new(ClaimTypes.Name, profile?.FullName ?? account.Email),
            new(ClaimTypes.GivenName, nameParts.FirstOrDefault() ?? ""),
            new(ClaimTypes.Surname, string.Join(' ', nameParts.Skip(1))),
            new("ver", account.TokenVersion.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N"))
        };
        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(issuer, audience, claims, notBefore: DateTime.UtcNow, expires: expires, signingCredentials: credentials);
        return (new JwtSecurityTokenHandler().WriteToken(token), expires);
    }
}
