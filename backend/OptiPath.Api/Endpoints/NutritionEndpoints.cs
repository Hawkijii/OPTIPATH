using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;
using OptiPath.Api.Services;

namespace OptiPath.Api.Endpoints;

public static class NutritionEndpoints
{
    public static RouteGroupBuilder MapNutritionEndpoints(this RouteGroupBuilder api)
    {
        var nutrition = api
            .MapGroup("/nutrition")
            .RequireAuthorization()
            .RequireRateLimiting("FoodLookup")
            .WithTags("Food catalogue");

        // ------------------------------------------------------------------ //
        // POST /nutrition/foods/search-rapid                                  //
        // Proxies to food-nutrition-information.p.rapidapi.com /foods/search  //
        // The API key never leaves the backend.                               //
        // ------------------------------------------------------------------ //
        nutrition.MapPost("/foods/search-rapid", async (
            RapidFoodSearchRequest body,
            RapidFoodNutritionService rapid,
            CancellationToken ct) =>
        {
            var query = (body.Query ?? "").Trim();
            if (query.Length is < 2 or > 200)
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["query"] = ["Enter at least 2 and no more than 200 characters."]
                });

            if (!rapid.IsConfigured)
                return Results.Problem(
                    detail: "RapidAPI food nutrition lookup is not configured on this server. " +
                            "Set RapidApi:FoodNutritionKey via dotnet user-secrets.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);

            try
            {
                var pageSize = Math.Clamp(body.PageSize ?? 8, 1, 20);
                var items    = await rapid.SearchFoodsAsync(query, pageSize, ct);

                // Normalised response — same shape as the local /foods/search endpoint,
                // plus an `ingredients` field for the allergy-matching layer.
                var rows = items.Select((x, i) => new
                {
                    id            = $"rapid:{x.FdcId}",
                    foodId        = (int?)null,
                    provider      = "RapidAPI",
                    providerFoodId = x.FdcId.ToString(),
                    barcode       = (string?)null,
                    name          = x.Name,
                    serving       = x.Serving,
                    servingGrams  = x.ServingGrams,
                    calories      = x.Calories,
                    protein       = x.Protein,
                    carbs         = x.Carbs,
                    fat           = x.Fat,
                    category      = x.Category,
                    brand         = x.Brand,
                    source        = "RapidAPI",
                    ingredients   = x.Ingredients   // raw USDA ingredient list
                }).ToList();

                return Results.Ok(rows);
            }
            catch (HttpRequestException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status502BadGateway);
            }
            catch (InvalidOperationException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }
        });

        // ------------------------------------------------------------------ //
        // GET /nutrition/foods/rapid/{fdcId}                                  //
        // Fetches the full detail for one food item (includes ingredients).   //
        // ------------------------------------------------------------------ //
        nutrition.MapGet("/foods/rapid/{fdcId:int}", async (
            int fdcId,
            RapidFoodNutritionService rapid,
            CancellationToken ct) =>
        {
            if (fdcId <= 0)
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["fdcId"] = ["fdcId must be a positive integer."]
                });

            if (!rapid.IsConfigured)
                return Results.Problem(
                    detail: "RapidAPI food nutrition lookup is not configured on this server.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);

            try
            {
                var item = await rapid.GetFoodDetailAsync(fdcId, ct);
                if (item is null)
                    return Results.NotFound(new { message = "Food not found in the RapidAPI catalogue." });

                return Results.Ok(new
                {
                    id            = $"rapid:{item.FdcId}",
                    foodId        = (int?)null,
                    provider      = "RapidAPI",
                    providerFoodId = item.FdcId.ToString(),
                    barcode       = (string?)null,
                    name          = item.Name,
                    serving       = item.Serving,
                    servingGrams  = item.ServingGrams,
                    calories      = item.Calories,
                    protein       = item.Protein,
                    carbs         = item.Carbs,
                    fat           = item.Fat,
                    category      = item.Category,
                    brand         = item.Brand,
                    source        = "RapidAPI",
                    ingredients   = item.Ingredients
                });
            }
            catch (HttpRequestException ex)
            {
                return Results.Problem(
                    detail: ex.Message,
                    statusCode: StatusCodes.Status502BadGateway);
            }
        });

        // ------------------------------------------------------------------ //
        // GET /nutrition/foods/search                                         //
        // Existing local database search — unchanged.                        //
        // ------------------------------------------------------------------ //
        nutrition.MapGet("/foods/search", async (string q, AppDbContext db, CancellationToken ct) =>
        {
            var query = (q ?? "").Trim();
            if (query.Length is < 2 or > 100)
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["q"] = ["Enter at least 2 and no more than 100 characters."]
                });

            // AI scan drafts must not appear as reusable catalogue entries.
            var rows = await db.Foods.AsNoTracking()
                .Where(x => x.DataSource != "AI Estimate" &&
                            (x.FoodName.Contains(query) ||
                             (x.Brand != null && x.Brand.Contains(query))))
                .OrderBy(x => x.FoodName)
                .Take(20)
                .Select(x => new
                {
                    id            = x.FoodId.ToString(),
                    foodId        = x.FoodId,
                    provider      = x.DataSource,
                    providerFoodId = x.ExternalFoodId,
                    barcode       = x.Barcode,
                    name          = x.FoodName,
                    serving       = $"{x.ServingWeightG:0.#} g",
                    servingGrams  = x.ServingWeightG,
                    calories      = x.CaloriesKcal,
                    protein       = x.ProteinG,
                    carbs         = x.CarbsG,
                    fat           = x.FatG,
                    category      = x.FoodCategory,
                    brand         = x.Brand,
                    source        = x.DataSource,
                    ingredients   = x.Ingredients,
                    commonAllergens = x.CommonAllergens
                })
                .ToListAsync(ct);

            return Results.Ok(rows);
        });

        // ------------------------------------------------------------------ //
        // GET /nutrition/barcodes/{barcode}                                   //
        // Existing barcode lookup — unchanged.                               //
        // ------------------------------------------------------------------ //
        nutrition.MapGet("/barcodes/{barcode}", async (string barcode, AppDbContext db, CancellationToken ct) =>
        {
            var value = (barcode ?? "").Trim();
            if (value.Length is < 8 or > 20 || value.Any(c => !char.IsDigit(c)))
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["barcode"] = ["Enter a valid numeric barcode."]
                });

            var row = await db.Foods.AsNoTracking()
                .SingleOrDefaultAsync(x => x.Barcode == value, ct);

            if (row is null)
                return Results.NotFound(new
                {
                    message = "Barcode is not in the local food catalogue yet. Use manual entry or search by food name."
                });

            return Results.Ok(new
            {
                id            = row.FoodId.ToString(),
                foodId        = row.FoodId,
                provider      = row.DataSource,
                name          = row.FoodName,
                serving       = $"{row.ServingWeightG:0.#} g",
                servingGrams  = row.ServingWeightG,
                calories      = row.CaloriesKcal,
                protein       = row.ProteinG,
                carbs         = row.CarbsG,
                fat           = row.FatG,
                source        = row.DataSource,
                ingredients   = row.Ingredients,
                commonAllergens = row.CommonAllergens
            });
        });

        return api;
    }
}

/// <summary>Request body for POST /nutrition/foods/search-rapid.</summary>
public sealed record RapidFoodSearchRequest(string? Query, int? PageSize);
