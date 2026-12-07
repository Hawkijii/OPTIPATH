using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;
using OptiPath.Api.Domain;
using OptiPath.Api.Services;

namespace OptiPath.Api.Endpoints;

public static class ScanEndpoints
{
    public static RouteGroupBuilder MapScanEndpoints(this RouteGroupBuilder api)
    {
        var scans = api.MapGroup("/meals").RequireAuthorization().WithTags("Meal scanning");
        scans.MapPost("/scan", async (IFormFile? image, [FromForm] string? source, [FromForm] bool aiConsent,
            ClaimsPrincipal principal, AppDbContext db, AiFoodScanner scanner,
            ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var logger = loggerFactory.CreateLogger("OptiPath.MealScan");
            if (!aiConsent)
                return Results.BadRequest(new { message = "Consent is required before sending a meal photo for AI food analysis." });
            if (image is null || image.Length == 0)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["Choose a meal photo to analyze."] });
            if (image.Length > 8 * 1024 * 1024)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["The image must be 8 MB or smaller."] });

            var mime = image.ContentType.ToLowerInvariant();
            if (mime is not ("image/jpeg" or "image/png" or "image/webp"))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["Use a JPG, PNG, or WebP image."] });

            await using (var headerStream = image.OpenReadStream())
            {
                var header = new byte[12];
                var read = await headerStream.ReadAsync(header.AsMemory(0, header.Length), ct);
                if (!HasValidSignature(header, read, mime))
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["The image file signature does not match its declared type."] });
            }

            if (!scanner.IsConfigured)
                return Results.Problem(
                    "The meal scanner is not configured yet. configure the AI food-analysis service in the backend, or use Add Food Manually. No meal has been saved.",
                    statusCode: StatusCodes.Status501NotImplemented,
                    title: "AI scanner not configured");

            var userId = principal.UserId();
            var scan = new MealScan
            {
                UserId = userId,
                ImageSource = source == "Camera" ? "Camera" : "Upload",
                ScanStatus = "Processing",
                Provider = "AI Food Analysis"
            };
            db.MealScans.Add(scan);
            await db.SaveChangesAsync(ct);

            IReadOnlyList<ScannedFoodResult> detections;
            try
            {
                await using var stream = image.OpenReadStream();
                detections = await scanner.AnalyzeAsync(stream, mime, ct);
            }
            catch (HttpRequestException ex)
            {
                logger.LogWarning(ex, "AI food-analysis provider failed for scan {ScanId}.", scan.ScanId);
                scan.ScanStatus = "Failed";
                scan.ErrorMessage = "AI food-analysis request failed.";
                await db.SaveChangesAsync(ct);
                var status = ex.StatusCode == System.Net.HttpStatusCode.TooManyRequests
                    ? StatusCodes.Status429TooManyRequests
                    : StatusCodes.Status502BadGateway;
                return Results.Problem(
                    "OptiPath AI could not complete this scan. Your meal was not saved. Try again later or add food manually.",
                    statusCode: status,
                    title: "Meal scanner unavailable");
            }
            catch (TaskCanceledException ex) when (!ct.IsCancellationRequested)
            {
                logger.LogWarning(ex, "AI food-analysis provider timed out for scan {ScanId}.", scan.ScanId);
                scan.ScanStatus = "Failed";
                scan.ErrorMessage = "AI food-analysis request timed out.";
                await db.SaveChangesAsync(ct);
                return Results.Problem(
                    "Meal scanning timed out. Try again or add food manually.",
                    statusCode: StatusCodes.Status504GatewayTimeout,
                    title: "Meal scan timed out");
            }
            catch (JsonException ex)
            {
                logger.LogWarning(ex, "AI food-analysis provider returned invalid JSON for scan {ScanId}.", scan.ScanId);
                scan.ScanStatus = "Failed";
                scan.ErrorMessage = "AI food-analysis response was invalid.";
                await db.SaveChangesAsync(ct);
                return Results.Problem(
                    "The meal scanner returned an invalid response. Try again later or add food manually.",
                    statusCode: StatusCodes.Status502BadGateway,
                    title: "Meal scanner unavailable");
            }

            if (detections.Count == 0)
            {
                scan.ScanStatus = "Failed";
                scan.ErrorMessage = "No foods were identified.";
                await db.SaveChangesAsync(ct);
                return Results.Problem(
                    "No clear food was identified. Try another image or add food manually.",
                    statusCode: StatusCodes.Status422UnprocessableEntity,
                    title: "No food detected");
            }

            try
            {
                var output = new List<object>();
                foreach (var detected in detections)
                {
                    // Only an explicitly imported, verified PhilFCT catalogue row can replace
                    // AI nutrition estimate. Matching is deliberately exact to avoid
                    // assigning the wrong dish's nutrients to a visually similar Filipino meal.
                    var philFctFood = await db.Foods.AsNoTracking().FirstOrDefaultAsync(
                        x => x.DataSource == "PhilFCT" && x.FoodName == detected.Name,
                        ct);

                    Food foodRecord;
                    decimal calories;
                    decimal protein;
                    decimal carbs;
                    decimal fat;
                    string provider;
                    string nutritionSource;

                    if (philFctFood is not null)
                    {
                        var multiplier = detected.EstimatedWeightG / philFctFood.ServingWeightG;
                        foodRecord = philFctFood;
                        calories = decimal.Round(philFctFood.CaloriesKcal * multiplier, 1);
                        protein = decimal.Round(philFctFood.ProteinG * multiplier, 1);
                        carbs = decimal.Round(philFctFood.CarbsG * multiplier, 1);
                        fat = decimal.Round(philFctFood.FatG * multiplier, 1);
                        provider = "PhilFCT";
                        nutritionSource = "PhilFCT reference values scaled to estimated portion";
                    }
                    else
                    {
                        // FoodId is required by the existing SCAN_DETECTED_FOOD FK. Keep this
                        // row tagged as an AI estimate so it can be excluded from trusted manual search.
                        foodRecord = await db.Foods.FirstOrDefaultAsync(
                            x => x.DataSource == "AI Estimate" && x.FoodName == detected.Name,
                            ct) ?? new Food
                            {
                                FoodName = detected.Name,
                                FoodCategory = detected.Category,
                                ServingWeightG = detected.EstimatedWeightG,
                                CaloriesKcal = detected.CaloriesKcal,
                                ProteinG = detected.ProteinG,
                                CarbsG = detected.CarbsG,
                                FatG = detected.FatG,
                                DataSource = "AI Estimate"
                            };
                        if (foodRecord.FoodId == 0)
                        {
                            db.Foods.Add(foodRecord);
                            await db.SaveChangesAsync(ct);
                        }

                        calories = detected.CaloriesKcal;
                        protein = detected.ProteinG;
                        carbs = detected.CarbsG;
                        fat = detected.FatG;
                        provider = "AI Estimate";
                        nutritionSource = "OptiPath AI estimate — review before saving";
                    }

                    db.ScanDetectedFoods.Add(new ScanDetectedFood
                    {
                        ScanId = scan.ScanId,
                        FoodId = foodRecord.FoodId,
                        EstimatedWeightG = detected.EstimatedWeightG,
                        Quantity = 1
                    });

                    output.Add(new
                    {
                        id = foodRecord.FoodId.ToString(),
                        foodId = foodRecord.FoodId,
                        provider,
                        providerFoodId = foodRecord.ExternalFoodId,
                        name = detected.Name,
                        category = detected.Category,
                        serving = $"{detected.EstimatedWeightG:0.#} g estimated portion",
                        servingGrams = detected.EstimatedWeightG,
                        servings = 1,
                        calories,
                        protein,
                        carbs,
                        fat,
                        source = nutritionSource,
                        ingredients   = foodRecord.Ingredients,
                        commonAllergens = foodRecord.CommonAllergens
                    });
                }

                scan.ScanStatus = "Completed";
                scan.ErrorMessage = null;
                await db.SaveChangesAsync(ct);

                return Results.Ok(new
                {
                    scanId = scan.ScanId,
                    items = output,
                    disclaimer = "Food recognition and portion sizes are estimates. PhilFCT values are used only when an exact verified food match exists. Review each food and serving before saving."
                });
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed while saving scan results for user {UserId}, scan {ScanId}.", userId, scan.ScanId);
                throw;
            }
        }).DisableAntiforgery().RequireRateLimiting("MealScan");

        return api;
    }

    private static bool HasValidSignature(byte[] bytes, int length, string mime)
    {
        if (mime == "image/jpeg") return length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF;
        if (mime == "image/png") return length >= 8 && bytes.Take(8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A });
        if (mime == "image/webp") return length >= 12 && System.Text.Encoding.ASCII.GetString(bytes, 0, 4) == "RIFF" && System.Text.Encoding.ASCII.GetString(bytes, 8, 4) == "WEBP";
        return false;
    }
}
