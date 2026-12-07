using System.Net.Http.Json;
using System.Text.Json;
using System.Web;

namespace OptiPath.Api.Services;

/// <summary>
/// Calls the USDA FoodData Central proxy on RapidAPI
/// (food-nutrition-information.p.rapidapi.com).
///
/// Search:  GET /foods/search?query=&lt;term&gt;&amp;pageSize=8
/// Detail:  GET /food/{fdcId}
///
/// The API key must be set via dotnet user-secrets:
///   dotnet user-secrets set "RapidApi:FoodNutritionKey" "YOUR_KEY"
/// </summary>
public sealed class RapidFoodNutritionService(HttpClient http, IConfiguration configuration)
{
    private const string BaseUrl    = "https://food-nutrition-information.p.rapidapi.com";
    private const string RapidHost  = "food-nutrition-information.p.rapidapi.com";

    // USDA nutrient IDs used to extract macros from the foodNutrients array.
    private const int NutrientIdEnergy  = 1008;   // kcal
    private const int NutrientIdProtein = 1003;   // g
    private const int NutrientIdFat     = 1004;   // g  "Total lipid (fat)"
    private const int NutrientIdCarbs   = 1005;   // g  "Carbohydrate, by difference"

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(configuration["RapidApi:FoodNutritionKey"]);

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------

    /// <summary>
    /// Searches foods by text query and returns up to <paramref name="pageSize"/>
    /// normalised results.
    /// </summary>
    public async Task<IReadOnlyList<RapidFoodResult>> SearchFoodsAsync(
        string query,
        int pageSize,
        CancellationToken ct)
    {
        var key = RequireKey();
        var url = $"{BaseUrl}/foods/search?query={Uri.EscapeDataString(query)}&pageSize={pageSize}";

        using var response = await SendGetAsync(url, key, ct);
        await EnsureSuccessAsync(response);

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStreamAsync(ct));
        var root = doc.RootElement;

        if (!root.TryGetProperty("foods", out var foodsEl) ||
            foodsEl.ValueKind != JsonValueKind.Array)
            return [];

        var results = new List<RapidFoodResult>();
        foreach (var item in foodsEl.EnumerateArray().Take(pageSize))
        {
            var r = ParseSearchItem(item);
            if (r is not null) results.Add(r);
        }
        return results;
    }

    /// <summary>
    /// Fetches the full detail for a single food by its FDC ID and returns one
    /// normalised result, or <c>null</c> if the response cannot be parsed.
    /// </summary>
    public async Task<RapidFoodResult?> GetFoodDetailAsync(int fdcId, CancellationToken ct)
    {
        var key = RequireKey();
        var url = $"{BaseUrl}/food/{fdcId}";

        using var response = await SendGetAsync(url, key, ct);
        await EnsureSuccessAsync(response);

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStreamAsync(ct));
        return ParseDetailItem(doc.RootElement);
    }

    // -------------------------------------------------------------------------
    // Parsing helpers
    // -------------------------------------------------------------------------

    /// <summary>
    /// Parses one item from the /foods/search response.
    /// foodNutrients items have shape: { nutrientId, nutrientName, value, unitName }
    /// </summary>
    private static RapidFoodResult? ParseSearchItem(JsonElement item)
    {
        var fdcId       = ReadInt(item, "fdcId");
        var name        = ReadString(item, "description") ?? "";
        var brand       = ReadString(item, "brandName") ?? ReadString(item, "brandOwner") ?? "";
        var category    = ReadString(item, "foodCategory") ?? ReadString(item, "brandedFoodCategory") ?? "Food";
        var ingredients = ReadString(item, "ingredients");
        var servingG    = ReadDecimal(item, "servingSize") ?? 100m;
        var servingUnit = ReadString(item, "servingSizeUnit") ?? "g";
        var serving     = $"{servingG:0.#} {servingUnit}";

        // Extract macros from foodNutrients array
        var (calories, protein, fat, carbs) = ExtractNutrientsFromArray(item, "foodNutrients", isSearch: true);

        // Skip results with no usable nutrition data
        if (calories <= 0 && protein <= 0 && fat <= 0 && carbs <= 0)
            return null;

        name = string.IsNullOrWhiteSpace(name) ? "Unknown food" : name.Trim();
        if (!string.IsNullOrWhiteSpace(brand))
            name = $"{Capitalize(name)} ({brand.Trim()})";

        return new RapidFoodResult(
            FdcId:       fdcId,
            Name:        name.Length > 150 ? name[..150] : name,
            Brand:       brand,
            Category:    category.Length > 60 ? category[..60] : category,
            Ingredients: ingredients,
            Serving:     serving,
            ServingGrams: Math.Max(1, servingG),
            Calories:    Math.Max(0, calories),
            Protein:     Math.Max(0, protein),
            Carbs:       Math.Max(0, carbs),
            Fat:         Math.Max(0, fat));
    }

    /// <summary>
    /// Parses the /food/{fdcId} detail response.
    /// foodNutrients items have shape: { nutrient: { id, name, unitName }, amount }
    /// labelNutrients has shape: { calories: { value }, protein: { value }, ... }
    /// </summary>
    private static RapidFoodResult? ParseDetailItem(JsonElement root)
    {
        var fdcId       = ReadInt(root, "fdcId");
        var name        = ReadString(root, "description") ?? "Unknown food";
        var brand       = ReadString(root, "brandName") ?? ReadString(root, "brandOwner") ?? "";
        var category    = ReadString(root, "brandedFoodCategory") ?? ReadString(root, "foodCategory") ?? "Food";
        var ingredients = ReadString(root, "ingredients");
        var servingG    = ReadDecimal(root, "servingSize") ?? 100m;
        var servingUnit = ReadString(root, "servingSizeUnit") ?? "g";
        var serving     = $"{servingG:0.#} {servingUnit}";

        // Prefer labelNutrients (per-serving label values) if present.
        var (calories, protein, fat, carbs) = ExtractLabelNutrients(root)
            ?? ExtractNutrientsFromArray(root, "foodNutrients", isSearch: false);

        if (calories <= 0 && protein <= 0 && fat <= 0 && carbs <= 0)
            return null;

        name = name.Trim();
        if (!string.IsNullOrWhiteSpace(brand))
            name = $"{Capitalize(name)} ({brand.Trim()})";

        return new RapidFoodResult(
            FdcId:       fdcId,
            Name:        name.Length > 150 ? name[..150] : name,
            Brand:       brand,
            Category:    category.Length > 60 ? category[..60] : category,
            Ingredients: ingredients,
            Serving:     serving,
            ServingGrams: Math.Max(1, servingG),
            Calories:    Math.Max(0, calories),
            Protein:     Math.Max(0, protein),
            Carbs:       Math.Max(0, carbs),
            Fat:         Math.Max(0, fat));
    }

    /// <summary>
    /// Reads macros from the labelNutrients object in the detail response.
    /// Shape: { calories: { value }, protein: { value }, fat: { value }, carbohydrates: { value } }
    /// Returns null when labelNutrients is absent or all zero.
    /// </summary>
    private static (decimal cal, decimal pro, decimal fat, decimal carb)?
        ExtractLabelNutrients(JsonElement root)
    {
        if (!root.TryGetProperty("labelNutrients", out var ln) ||
            ln.ValueKind != JsonValueKind.Object)
            return null;

        var cal  = ReadNestedValue(ln, "calories");
        var pro  = ReadNestedValue(ln, "protein");
        var fat  = ReadNestedValue(ln, "fat");
        var carb = ReadNestedValue(ln, "carbohydrates");

        if (cal <= 0 && pro <= 0 && fat <= 0 && carb <= 0) return null;
        return (cal, pro, fat, carb);
    }

    // { calories: { value: 100 } }
    private static decimal ReadNestedValue(JsonElement parent, string key)
    {
        if (!parent.TryGetProperty(key, out var obj) || obj.ValueKind != JsonValueKind.Object)
            return 0m;
        return ReadDecimal(obj, "value") ?? 0m;
    }

    /// <summary>
    /// Reads macros from the foodNutrients array.
    /// Search shape:  { nutrientId, value }
    /// Detail shape:  { nutrient: { id }, amount }
    /// </summary>
    private static (decimal cal, decimal pro, decimal fat, decimal carb)
        ExtractNutrientsFromArray(JsonElement root, string arrayField, bool isSearch)
    {
        if (!root.TryGetProperty(arrayField, out var arr) ||
            arr.ValueKind != JsonValueKind.Array)
            return (0, 0, 0, 0);

        decimal cal = 0, pro = 0, fat = 0, carb = 0;

        foreach (var n in arr.EnumerateArray())
        {
            int id;
            decimal amount;

            if (isSearch)
            {
                // { nutrientId: 1003, value: 14.3 }
                id     = ReadInt(n, "nutrientId");
                amount = ReadDecimal(n, "value") ?? 0m;
            }
            else
            {
                // { nutrient: { id: 1003 }, amount: 14.3 }
                if (!n.TryGetProperty("nutrient", out var nutrientObj)) continue;
                id     = ReadInt(nutrientObj, "id");
                amount = ReadDecimal(n, "amount") ?? 0m;
            }

            switch (id)
            {
                case NutrientIdEnergy:  cal  = amount; break;
                case NutrientIdProtein: pro  = amount; break;
                case NutrientIdFat:     fat  = amount; break;
                case NutrientIdCarbs:   carb = amount; break;
            }
        }

        return (cal, pro, fat, carb);
    }

    // -------------------------------------------------------------------------
    // HTTP helpers
    // -------------------------------------------------------------------------

    private string RequireKey()
    {
        var key = configuration["RapidApi:FoodNutritionKey"];
        if (string.IsNullOrWhiteSpace(key))
            throw new InvalidOperationException(
                "RapidAPI food nutrition key is not configured. " +
                "Run: dotnet user-secrets set \"RapidApi:FoodNutritionKey\" \"YOUR_KEY\"");
        return key;
    }

    private async Task<HttpResponseMessage> SendGetAsync(string url, string key, CancellationToken ct)
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, url);
        req.Headers.Add("x-rapidapi-host", RapidHost);
        req.Headers.Add("x-rapidapi-key", key);
        return await http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
    }

    private static async Task EnsureSuccessAsync(HttpResponseMessage response)
    {
        if (response.IsSuccessStatusCode) return;
        var status = (int)response.StatusCode;
        throw status switch
        {
            401 or 403 => new HttpRequestException(
                "RapidAPI key is invalid or the food-nutrition-information subscription is inactive."),
            429 => new HttpRequestException(
                "RapidAPI rate limit reached. Try again in a moment."),
            _ => new HttpRequestException(
                $"RapidAPI food nutrition service returned HTTP {status}.")
        };
    }

    // -------------------------------------------------------------------------
    // JSON primitive readers
    // -------------------------------------------------------------------------

    private static string? ReadString(JsonElement el, string key) =>
        el.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String
            ? v.GetString()
            : null;

    private static int ReadInt(JsonElement el, string key)
    {
        if (!el.TryGetProperty(key, out var v)) return 0;
        if (v.TryGetInt32(out var i)) return i;
        if (v.ValueKind == JsonValueKind.String &&
            int.TryParse(v.GetString(), out var parsed)) return parsed;
        return 0;
    }

    private static decimal? ReadDecimal(JsonElement el, string key)
    {
        if (!el.TryGetProperty(key, out var v)) return null;
        if (v.TryGetDecimal(out var d)) return d;
        if (v.ValueKind == JsonValueKind.String &&
            decimal.TryParse(v.GetString(),
                System.Globalization.NumberStyles.Any,
                System.Globalization.CultureInfo.InvariantCulture,
                out var parsed))
            return parsed;
        return null;
    }

    private static string Capitalize(string s) =>
        string.IsNullOrEmpty(s) ? s : char.ToUpperInvariant(s[0]) + s[1..].ToLowerInvariant();
}

/// <summary>
/// Normalised food result returned by RapidFoodNutritionService.
/// Ingredients is the raw ingredient list string from the USDA data —
/// used by the allergy matching layer.
/// </summary>
public sealed record RapidFoodResult(
    int     FdcId,
    string  Name,
    string  Brand,
    string  Category,
    string? Ingredients,   // raw USDA ingredient text, may be null
    string  Serving,
    decimal ServingGrams,
    decimal Calories,
    decimal Protein,
    decimal Carbs,
    decimal Fat);
