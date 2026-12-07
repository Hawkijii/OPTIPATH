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
            Recognize common Filipino dishes and their standard names when the image supports them.
            Covered dishes include but are not limited to:

            Main dishes: adobo (chicken, pork, or mixed), sinigang (identify the visible protein —
            baboy, hipon, isda, baka — only when clear), tinola, kare-kare, menudo, afritada,
            mechado, paksiw, pinakbet, laing, Bicol express, sisig, chicken inasal, lechon kawali,
            lechon (whole roasted), dinuguan, caldereta, pochero, bulalo, kilawin/kinilaw, nilaga,
            pininyahang manok, pork humba, pork binagoongan, tortang talong, giniling, embutido.

            Silog meals: tapsilog, longsilog, tocilog, bangsilog, hotsilog, spamsilog, cornsilog,
            chicksilog, adosilog. Each silog should be listed as one item (e.g. "Tapsilog") unless
            the components are clearly on separate plates.

            Noodles and rice dishes: pancit canton, pancit bihon, pancit palabok, miki, lomi,
            sotanghon, arroz caldo, lugaw, goto, champorado, java rice, garlic rice (sinangag),
            fried rice, steamed white rice, yellow rice.

            Snacks and street food: lumpia shanghai, lumpiang sariwa, kwek-kwek, tokneneng,
            fish ball, squid ball, isaw, betamax, turon, banana cue, kamote cue, siomai, empanada,
            kikiam, chicharon, kropek, puto, bibingka, suman, kutsinta, biko, kalamay, palitaw.

            Desserts: halo-halo, leche flan, ube halaya, buko pandan, mais con yelo,
            ginataang bilo-bilo, maja blanca, sapin-sapin, pichi-pichi, buko salad, buko pie,
            taho, dirty ice cream, brazo de mercedes, sans rival, polvoron.

            Breads and pastries: pandesal, ensaymada, mamon, monay, tasty bread, Spanish bread,
            putok, star bread.

            INTERNATIONAL AND COMMON FOODS:
            Also recognize plain rice, eggs (fried, scrambled, boiled, poached), bread, toast,
            sandwiches, burgers, pizza, pasta (spaghetti, carbonara, lasagna), fried chicken,
            grilled chicken, roast chicken, grilled fish, fried fish, grilled pork, bacon,
            hotdog/sausage, corned beef, sardines, tuna (canned or fresh), vegetables (name the
            specific vegetable when clearly identifiable), salad, soup, fruit (name the specific
            fruit), oatmeal, cereal, pancakes, waffles, french fries, chips/crisps, chocolate,
            cake, cookies, doughnuts, ice cream, yogurt, cheese, milk, coffee, juice, soft drinks.

            RECOGNITION RULES:
            - Identify separate visible components separately when clearly distinguishable (e.g.
              steamed rice + chicken adobo + atchara).
            - Do not split one mixed dish into individual ingredients that cannot be seen separately.
            - Do not infer a dish from the user's nationality or location alone.
            - If the exact dish is unclear, return a cautious generic name (e.g. "Braised pork dish")
              rather than guessing a specific dish name.
            - Return at most 8 items.

            For each visible item, estimate the edible portion weight in grams and provide a rough
            estimate of calories, protein, carbohydrates, and fat for that whole estimated portion.
            These are fallback estimates only. A photo cannot reveal hidden oil, sugar, sauces,
            recipe quantities, or exact weight. All nutrient values must be non-negative and
            estimatedWeightG must be greater than zero.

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
