using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace OptiPath.Api.Services;

public sealed class ResendEmailService(HttpClient http, IConfiguration configuration)
{
    public bool IsConfigured => !string.IsNullOrWhiteSpace(configuration["Email:ResendApiKey"]) && !string.IsNullOrWhiteSpace(configuration["Email:From"]);

    public async Task SendAsync(string recipient, string subject, string html, CancellationToken ct)
    {
        var key = configuration["Email:ResendApiKey"];
        var from = configuration["Email:From"];
        if (string.IsNullOrWhiteSpace(key) || string.IsNullOrWhiteSpace(from)) throw new InvalidOperationException("Email delivery is not configured.");
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        request.Content = JsonContent.Create(new { from, to = new[] { recipient }, subject, html });
        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var providerDetails = await response.Content.ReadAsStringAsync(ct);
            if (providerDetails.Length > 1200) providerDetails = providerDetails[..1200];
            throw new HttpRequestException(
                $"Resend returned HTTP {(int)response.StatusCode}: {providerDetails}",
                null,
                response.StatusCode);
        }
    }
}
