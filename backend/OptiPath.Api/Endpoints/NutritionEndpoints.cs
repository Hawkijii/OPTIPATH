using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;

namespace OptiPath.Api.Endpoints;

public static class NutritionEndpoints
{
    public static RouteGroupBuilder MapNutritionEndpoints(this RouteGroupBuilder api)
    {
        var nutrition = api.MapGroup("/nutrition").RequireAuthorization().RequireRateLimiting("FoodLookup").WithTags("Food catalogue");
        nutrition.MapGet("/foods/search", async (string q, AppDbContext db, CancellationToken ct) =>
        {
            var query = (q ?? "").Trim();
            if (query.Length is < 2 or > 100)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["q"] = ["Enter at least 2 and no more than 100 characters."] });

            // AI scan drafts are estimates tied to a particular photo/portion. They must
            // not appear as reusable catalogue entries in manual food search.
            var rows = await db.Foods.AsNoTracking()
                .Where(x => x.DataSource != "AI Estimate" &&
                    (x.FoodName.Contains(query) || (x.Brand != null && x.Brand.Contains(query))))
                .OrderBy(x => x.FoodName)
                .Take(20)
                .Select(x => new
                {
                    id = x.FoodId.ToString(),
                    foodId = x.FoodId,
                    provider = x.DataSource,
                    providerFoodId = x.ExternalFoodId,
                    barcode = x.Barcode,
                    name = x.FoodName,
                    serving = $"{x.ServingWeightG:0.#} g",
                    servingGrams = x.ServingWeightG,
                    calories = x.CaloriesKcal,
                    protein = x.ProteinG,
                    carbs = x.CarbsG,
                    fat = x.FatG,
                    category = x.FoodCategory,
                    brand = x.Brand,
                    source = x.DataSource
                })
                .ToListAsync(ct);

            return Results.Ok(rows);
        });

        nutrition.MapGet("/barcodes/{barcode}", async (string barcode, AppDbContext db, CancellationToken ct) =>
        {
            var value = (barcode ?? "").Trim();
            if (value.Length is < 8 or > 20 || value.Any(c => !char.IsDigit(c)))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["barcode"] = ["Enter a valid numeric barcode."] });

            var row = await db.Foods.AsNoTracking().SingleOrDefaultAsync(x => x.Barcode == value, ct);
            if (row is null)
                return Results.NotFound(new { message = "Barcode is not in the local food catalogue yet. Use manual entry or search by food name." });

            return Results.Ok(new
            {
                id = row.FoodId.ToString(),
                foodId = row.FoodId,
                provider = row.DataSource,
                name = row.FoodName,
                serving = $"{row.ServingWeightG:0.#} g",
                servingGrams = row.ServingWeightG,
                calories = row.CaloriesKcal,
                protein = row.ProteinG,
                carbs = row.CarbsG,
                fat = row.FatG,
                source = row.DataSource
            });
        });

        return api;
    }
}
