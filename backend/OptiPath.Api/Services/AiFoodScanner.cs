using System.Net.Http.Json;
using System.Text.Json;

namespace OptiPath.Api.Services;

public sealed record ScannedFoodResult(
    string Name,
    string Category,
    decimal EstimatedWeightG,
    decimal CaloriesKcal,
    decimal ProteinG,
    decimal CarbsG,
    decimal FatG);

public sealed class AiFoodScanner(HttpClient http, IConfiguration configuration)
{
    public bool IsConfigured => !string.IsNullOrWhiteSpace(configuration["FoodAnalysis:ApiKey"]);

    public async Task<IReadOnlyList<ScannedFoodResult>> AnalyzeAsync(
        Stream imageStream,
        string mimeType,
        CancellationToken ct)
    {
        var apiKey = configuration["FoodAnalysis:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            throw new InvalidOperationException(
                "AI food analysis is not configured. Add FoodAnalysis:ApiKey using dotnet user-secrets.");
        }

        // Keep the model configurable so it can be changed without rebuilding the app.
        var model = configuration["FoodAnalysis:Model"] ?? "gemini-3.1-flash-lite";

        using var memory = new MemoryStream();
        await imageStream.CopyToAsync(memory, ct);
        var base64 = Convert.ToBase64String(memory.ToArray());

        // The model is asked to recognize Filipino dishes first. Its nutrient estimates are
        // only a fallback; ScanEndpoints prefers verified PhilFCT rows when an exact match exists.
        const string prompt = """
            You are OptiPath AI, a food-photo analysis assistant for users in the Philippines.
            Analyze only the foods visibly present in this single meal photo.

            FILIPINO-FOOD-FIRST RECOGNITION:
            Recognize common Filipino dishes and names when the image supports them, including
            adobo, sinigang (identify the visible main type only when clear), tinola, kare-kare,
            menudo, afritada, mechado, paksiw, pinakbet, laing, Bicol express, sisig, inasal,
            lechon kawali, tortang talong, lumpia, pancit, lugaw, arroz caldo, tapsilog and other
            silog meals, champorado, and common kakanin. Also recognize plain rice, vegetables,
            eggs, fish, meat, fruit, and drinks.

            Identify separate visible components separately when clearly distinguishable, such as
            rice, one ulam, and a side dish. Do not split one mixed dish into ingredients that cannot
            actually be seen. Do not infer a dish from the user's nationality or location alone.
            If the exact dish is unclear, return a cautious generic name instead of guessing.

            For each visible item, estimate the edible portion weight in grams. Also provide a rough
            estimate of calories, protein, carbohydrates, and fat for that whole estimated portion.
            These nutrition numbers are a fallback estimate only; do not present them as verified
            database values. A photo cannot reveal hidden oil, sugar, sauces, recipe quantities, or
            exact weight. Do not invent those details. All nutrient values must be non-negative and
            estimatedWeightG must be greater than zero. Return at most 8 items.

            Return one JSON object with an items array. If no food is visible, return {"items":[]}.
            """;

        var responseJsonSchema = new
        {
            type = "object",
            properties = new
            {
                items = new
                {
                    type = "array",
                    items = new
                    {
                        type = "object",
                        properties = new
                        {
                            name = new { type = "string" },
                            category = new { type = "string" },
                            estimatedWeightG = new { type = "number" },
                            caloriesKcal = new { type = "number" },
                            proteinG = new { type = "number" },
                            carbsG = new { type = "number" },
                            fatG = new { type = "number" }
                        },
                        required = new[]
                        {
                            "name", "category", "estimatedWeightG", "caloriesKcal",
                            "proteinG", "carbsG", "fatG"
                        }
                    }
                }
            },
            required = new[] { "items" }
        };

        var payload = new
        {
            contents = new[]
            {
                new
                {
                    parts = new object[]
                    {
                        new { inlineData = new { mimeType, data = base64 } },
                        new { text = prompt }
                    }
                }
            },
            generationConfig = new
            {
                responseMimeType = "application/json",
                responseJsonSchema,
                maxOutputTokens = 1600
            }
        };

        var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";
        using var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("x-goog-api-key", apiKey);
        request.Content = JsonContent.Create(payload);

        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException(
                $"AI provider returned HTTP {(int)response.StatusCode}. Check the configured model, API key, or quota.",
                null,
                response.StatusCode);
        }

        using var json = await JsonDocument.ParseAsync(
            await response.Content.ReadAsStreamAsync(ct),
            cancellationToken: ct);

        if (!json.RootElement.TryGetProperty("candidates", out var candidates) ||
            candidates.ValueKind != JsonValueKind.Array || candidates.GetArrayLength() == 0)
        {
            return [];
        }

        var candidate = candidates[0];
        if (!candidate.TryGetProperty("content", out var content) ||
            !content.TryGetProperty("parts", out var parts) ||
            parts.ValueKind != JsonValueKind.Array)
        {
            return [];
        }

        string? responseText = null;
        foreach (var part in parts.EnumerateArray())
        {
            if (part.TryGetProperty("text", out var textElement) &&
                textElement.ValueKind == JsonValueKind.String)
            {
                responseText = textElement.GetString();
                break;
            }
        }

        if (string.IsNullOrWhiteSpace(responseText)) return [];

        using var result = JsonDocument.Parse(responseText);
        if (!result.RootElement.TryGetProperty("items", out var items) ||
            items.ValueKind != JsonValueKind.Array)
        {
            return [];
        }

        var output = new List<ScannedFoodResult>();
        foreach (var item in items.EnumerateArray().Take(8))
        {
            var name = ReadString(item, "name").Trim();
            var grams = ReadDecimal(item, "estimatedWeightG");
            if (string.IsNullOrWhiteSpace(name) || grams <= 0) continue;

            var category = ReadString(item, "category").Trim();
            output.Add(new ScannedFoodResult(
                name.Length > 120 ? name[..120] : name,
                string.IsNullOrWhiteSpace(category)
                    ? "Filipino meal"
                    : category[..Math.Min(category.Length, 40)],
                Math.Clamp(grams, 1, 3000),
                Math.Clamp(ReadDecimal(item, "caloriesKcal"), 0, 10000),
                Math.Clamp(ReadDecimal(item, "proteinG"), 0, 1000),
                Math.Clamp(ReadDecimal(item, "carbsG"), 0, 1000),
                Math.Clamp(ReadDecimal(item, "fatG"), 0, 1000)));
        }

        return output;
    }

    private static string ReadString(JsonElement item, string name) =>
        item.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? ""
            : "";

    private static decimal ReadDecimal(JsonElement item, string name) =>
        item.TryGetProperty(name, out var value) && value.TryGetDecimal(out var number)
            ? number
            : 0m;
}
