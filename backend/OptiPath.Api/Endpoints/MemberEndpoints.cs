using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;
using OptiPath.Api.Domain;
using OptiPath.Api.Services;

namespace OptiPath.Api.Endpoints;

public static class MemberEndpoints
{
    public static RouteGroupBuilder MapMemberEndpoints(this RouteGroupBuilder api)
    {
        var member = api.MapGroup("").RequireAuthorization().WithTags("User workspace");

        member.MapGet("/profile", async (ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.UserId == principal.UserId(), ct);
            return account is null ? Results.NotFound() : Results.Ok(await ApiSupport.ProfileDtoAsync(db, account, ct));
        });

        member.MapPut("/profile", async (ProfileUpdateRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var profile = await db.UserProfiles.SingleOrDefaultAsync(x => x.UserId == userId, ct);
            if (profile is null) return Results.NotFound(new { message = "Complete onboarding before updating your profile." });
            var fullName = request.FullName?.Trim();
            if (fullName is null)
            {
                var name = new[] { request.FirstName?.Trim(), request.LastName?.Trim() }.Where(x => !string.IsNullOrWhiteSpace(x));
                fullName = string.Join(" ", name);
            }
            if (!string.IsNullOrWhiteSpace(fullName))
            {
                if (fullName.Length > 120) return Results.ValidationProblem(new Dictionary<string, string[]> { ["fullName"] = ["Name is too long."] });
                profile.FullName = fullName;
            }
            if (request.Age.HasValue) profile.Age = Math.Clamp(request.Age.Value, 13, 120);
            if (!string.IsNullOrWhiteSpace(request.Sex) && (request.Sex is "Male" or "Female" or "Other")) profile.Sex = request.Sex;
            if (request.HeightCm.HasValue && request.HeightCm.Value > 0) profile.HeightCm = request.HeightCm.Value;
            if (!string.IsNullOrWhiteSpace(request.ActivityLevel)) profile.ActivityLevel = request.ActivityLevel.Trim();
            if (request.Allergies is not null) profile.AllergiesRestrictions = request.Allergies.Trim();
            if (!string.IsNullOrWhiteSpace(request.GoalType)) profile.GoalId = await ApiSupport.ResolveGoalIdAsync(db, request.GoalType, ct);
            profile.UpdatedAt = DateTime.UtcNow;
            var latestRecordedWeight = await db.WeightLogs.Where(x => x.UserId == userId)
                .OrderByDescending(x => x.LogDate).ThenByDescending(x => x.WeightLogId)
                .Select(x => (decimal?)x.WeightKg).FirstOrDefaultAsync(ct);
            if (request.WeightKg is > 0 && request.WeightKg.Value != latestRecordedWeight)
            {
                var today = DateOnly.FromDateTime(DateTime.UtcNow);
                var latestToday = await db.WeightLogs.Where(x => x.UserId == userId && x.LogDate == today).OrderByDescending(x => x.WeightLogId).FirstOrDefaultAsync(ct);
                if (latestToday is null) db.WeightLogs.Add(new WeightLog { UserId = userId, LogDate = today, WeightKg = request.WeightKg.Value });
                else latestToday.WeightKg = request.WeightKg.Value;
            }
            var currentWeight = request.WeightKg ?? latestRecordedWeight;
            ApiSupport.UpdateDerivedMetrics(profile, currentWeight);
            if (request.DietPreferences is not null) await ApiSupport.ReplaceDietPreferencesAsync(db, profile.ProfileId, request.DietPreferences, ct);
            await db.SaveChangesAsync(ct);
            var account = await db.UserAccounts.SingleAsync(x => x.UserId == userId, ct);
            return Results.Ok(await ApiSupport.ProfileDtoAsync(db, account, ct));
        });

        member.MapGet("/profile/photo", async (ClaimsPrincipal principal, AppDbContext db, IWebHostEnvironment environment, HttpResponse response, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var fileName = await db.UserProfiles.AsNoTracking().Where(x => x.UserId == userId)
                .Select(x => x.ProfilePhoto).SingleOrDefaultAsync(ct);
            if (!TryGetProfilePhotoPath(fileName, userId, environment.ContentRootPath, out var photoPath, out var contentType) || !File.Exists(photoPath))
                return Results.NotFound();

            response.Headers.CacheControl = "no-store";
            response.Headers.XContentTypeOptions = "nosniff";
            return Results.File(photoPath, contentType, enableRangeProcessing: false);
        });

        member.MapPost("/profile/photo", async (IFormFile? image, ClaimsPrincipal principal, AppDbContext db,
            IWebHostEnvironment environment, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            if (image is null || image.Length == 0)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["Choose a profile picture to upload."] });
            if (image.Length > 5 * 1024 * 1024)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["The profile picture must be 5 MB or smaller."] });

            var extension = Path.GetExtension(image.FileName).ToLowerInvariant();
            var contentType = ProfilePhotoContentType(extension);
            if (contentType is null)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["Use a JPG, JPEG, PNG, or WebP image."] });

            var header = new byte[12];
            await using (var stream = image.OpenReadStream())
            {
                var read = await stream.ReadAsync(header.AsMemory(), ct);
                if (!HasProfilePhotoSignature(header, read, extension))
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["image"] = ["The image contents do not match its file type."] });
            }

            var userId = principal.UserId();
            var profile = await db.UserProfiles.SingleOrDefaultAsync(x => x.UserId == userId, ct);
            if (profile is null) return Results.NotFound(new { message = "Complete onboarding before uploading a profile picture." });

            var fileName = $"{Guid.NewGuid():N}{extension}";
            var photoDirectory = Path.Combine(environment.ContentRootPath, "App_Data", "profile-pictures", userId.ToString());
            Directory.CreateDirectory(photoDirectory);
            var photoPath = Path.Combine(photoDirectory, fileName);
            var logger = loggerFactory.CreateLogger("OptiPath.ProfilePhoto");
            try
            {
                await using var destination = new FileStream(photoPath, FileMode.CreateNew, FileAccess.Write, FileShare.None,
                    81920, FileOptions.Asynchronous | FileOptions.SequentialScan);
                await image.CopyToAsync(destination, ct);
            }
            catch
            {
                TryDeleteProfilePhoto(photoPath, logger, userId);
                throw;
            }

            var oldFileName = profile.ProfilePhoto;
            profile.ProfilePhoto = fileName;
            profile.UpdatedAt = DateTime.UtcNow;
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch
            {
                TryDeleteProfilePhoto(photoPath, logger, userId);
                throw;
            }

            if (TryGetProfilePhotoPath(oldFileName, userId, environment.ContentRootPath, out var oldPhotoPath, out _))
                TryDeleteProfilePhoto(oldPhotoPath, logger, userId);

            return Results.Ok(new { profilePhoto = "/api/profile/photo" });
        }).DisableAntiforgery();

        member.MapDelete("/profile/photo", async (ClaimsPrincipal principal, AppDbContext db, IWebHostEnvironment environment, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var profile = await db.UserProfiles.SingleOrDefaultAsync(x => x.UserId == userId, ct);
            if (profile is null) return Results.NotFound();

            var oldFileName = profile.ProfilePhoto;
            profile.ProfilePhoto = null;
            profile.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);

            if (TryGetProfilePhotoPath(oldFileName, userId, environment.ContentRootPath, out var photoPath, out _))
                TryDeleteProfilePhoto(photoPath, loggerFactory.CreateLogger("OptiPath.ProfilePhoto"), userId);

            return Results.NoContent();
        });

        member.MapGet("/goals", async (ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var target = await db.NutritionTargets.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == principal.UserId(), ct);
            return target is null ? Results.Ok(new { dailyCalorieTarget = 0, proteinTargetGrams = 0, carbohydrateTargetGrams = 0, fatTargetGrams = 0 })
                : Results.Ok(new { dailyCalorieTarget = target.DailyCalorieTargetKcal, proteinTargetGrams = target.ProteinTargetG, carbohydrateTargetGrams = target.CarbsTargetG, fatTargetGrams = target.FatTargetG });
        });

        member.MapPut("/goals", async (NutritionTargetRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (request.DailyCalorieTarget < 0 || request.ProteinTargetGrams < 0 || request.CarbohydrateTargetGrams < 0 || request.FatTargetGrams < 0)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["targets"] = ["Nutrition targets cannot be negative."] });
            var userId = principal.UserId();
            var target = await db.NutritionTargets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
            if (target is null) { target = new NutritionTarget { UserId = userId }; db.NutritionTargets.Add(target); }
            target.DailyCalorieTargetKcal = request.DailyCalorieTarget; target.ProteinTargetG = request.ProteinTargetGrams;
            target.CarbsTargetG = request.CarbohydrateTargetGrams; target.FatTargetG = request.FatTargetGrams; target.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { dailyCalorieTarget = target.DailyCalorieTargetKcal, proteinTargetGrams = target.ProteinTargetG, carbohydrateTargetGrams = target.CarbsTargetG, fatTargetGrams = target.FatTargetG });
        });

        member.MapGet("/meals", async (string? date, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (!DateOnly.TryParse(date, out var selectedDate)) selectedDate = DateOnly.FromDateTime(DateTime.UtcNow);
            var userId = principal.UserId();
            var rows = await db.MealLogs.AsNoTracking().Where(x => x.UserId == userId && x.MealDate == selectedDate)
                .OrderBy(x => x.CreatedAt).Include(x => x.Items).ToListAsync(ct);
            var output = rows.SelectMany(meal => meal.Items.Select(item => new
            {
                id = item.MealItemId.ToString(), mealId = meal.MealId, foodId = item.FoodId,
                date = meal.MealDate.ToString("yyyy-MM-dd"), meal = meal.MealType,
                name = item.FoodNameSnapshot,
                serving = $"{item.ServingWeightGSnapshot:0.#} g",
                servingGrams = item.ServingWeightGSnapshot,
                servings = item.Quantity,
                calories = item.CaloriesKcalSnapshot * item.Quantity,
                protein = item.ProteinGSnapshot * item.Quantity,
                carbs = item.CarbsGSnapshot * item.Quantity,
                fat = item.FatGSnapshot * item.Quantity,
                time = meal.CreatedAt.ToString("h:mm tt"),
                provider = "OptiPath", source = "OptiPath catalogue"
            }));
            return Results.Ok(output);
        });

        member.MapPost("/meals", async (CreateMealRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            if (!DateOnly.TryParse(request.Date, out var mealDate)) return Results.ValidationProblem(new Dictionary<string, string[]> { ["date"] = ["Enter a valid meal date."] });
            var mealType = request.Meal?.Trim() ?? "Lunch";
            if (mealType is not ("Breakfast" or "Lunch" or "Dinner" or "Snacks")) return Results.ValidationProblem(new Dictionary<string, string[]> { ["meal"] = ["Select a valid meal type."] });
            var items = request.Items ?? [];
            if (items.Length is < 1 or > 30) return Results.ValidationProblem(new Dictionary<string, string[]> { ["items"] = ["A meal must contain between 1 and 30 food items."] });
            if (items.Any(x => string.IsNullOrWhiteSpace(x.Name) || x.Servings <= 0 || x.ServingGrams <= 0 || x.Calories < 0 || x.Protein < 0 || x.Carbs < 0 || x.Fat < 0))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["items"] = ["Check each food name, serving, and nutrition value."] });
            if (request.ScanId.HasValue && !await db.MealScans.AnyAsync(x => x.ScanId == request.ScanId.Value && x.UserId == userId && (x.ScanStatus == "Completed" || x.ScanStatus == "Reviewed"), ct))
                return Results.BadRequest(new { message = "The selected meal scan is invalid or no longer available. Please scan again or add foods manually." });

            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var meal = new MealLog { UserId = userId, MealDate = mealDate, MealType = mealType, ScanId = request.ScanId };
            db.MealLogs.Add(meal);
            await db.SaveChangesAsync(ct);
            foreach (var item in items)
            {
                var name = item.Name!.Trim();
                var servings = item.Servings;
                var perServingCalories = item.Calories / servings;
                var perServingProtein = item.Protein / servings;
                var perServingCarbs = item.Carbs / servings;
                var perServingFat = item.Fat / servings;
                Food? food = item.FoodId.HasValue ? await db.Foods.SingleOrDefaultAsync(x => x.FoodId == item.FoodId.Value, ct) : null;
                if (food is null)
                {
                    // Map any external provider name to the allowed data_source values.
                    // The database CHECK constraint only permits: 'Manual', 'Demo', 'AI Estimate', 'PhilFCT', 'User entry'.
                    // RapidAPI, member-typed, and all other external sources are stored as 'User entry'.
                    var allowedSources = new[] { "Manual", "Demo", "AI Estimate", "PhilFCT", "User entry" };
                    var rawProvider = (item.Provider ?? "").Trim();
                    var dataSource = allowedSources.Contains(rawProvider) ? rawProvider : "User entry";

                    // If the food came from an external catalogue (has a providerFoodId), try to
                    // reuse an existing Food row with the same (data_source, external_food_id) pair
                    // instead of inserting a duplicate that would violate the unique index.
                    var externalId = string.IsNullOrWhiteSpace(item.ProviderFoodId) ? null : item.ProviderFoodId;
                    if (externalId is not null)
                        food = await db.Foods.SingleOrDefaultAsync(
                            x => x.DataSource == dataSource && x.ExternalFoodId == externalId, ct);

                    if (food is null)
                    {
                        food = new Food
                        {
                            FoodName      = name.Length > 120 ? name[..120] : name,
                            FoodCategory  = "User entry",
                            ServingWeightG = item.ServingGrams,
                            CaloriesKcal  = perServingCalories,
                            ProteinG      = perServingProtein,
                            CarbsG        = perServingCarbs,
                            FatG          = perServingFat,
                            DataSource    = dataSource,
                            ExternalFoodId = externalId,
                            Barcode       = item.Barcode,
                        };
                        db.Foods.Add(food);
                        await db.SaveChangesAsync(ct);
                    }

                }
                meal.TotalKcal += item.Calories; meal.TotalProteinG += item.Protein; meal.TotalCarbsG += item.Carbs; meal.TotalFatG += item.Fat;
                db.MealItems.Add(new MealItem
                {
                    MealId = meal.MealId, FoodId = food.FoodId, Quantity = servings, PortionG = item.ServingGrams * servings,
                    FoodNameSnapshot = name.Length > 120 ? name[..120] : name, ServingWeightGSnapshot = item.ServingGrams,
                    CaloriesKcalSnapshot = perServingCalories, ProteinGSnapshot = perServingProtein,
                    CarbsGSnapshot = perServingCarbs, FatGSnapshot = perServingFat
                });
            }
            if (request.ScanId.HasValue)
            {
                var scan = await db.MealScans.SingleAsync(x => x.ScanId == request.ScanId.Value && x.UserId == userId, ct);
                scan.ScanStatus = "Reviewed";
            }
            await db.SaveChangesAsync(ct);
            await ApiSupport.UpdateDailySummaryAsync(db, userId, mealDate, ct);
            var timeZone = NotificationAutomation.ResolveTimeZone(request.TimeZone);
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, timeZone));
            await NotificationAutomation.ReconcileStreakAsync(db, userId, today, ct);
            if (mealDate == today)
                await ApiSupport.UpdateStreakAsync(db, userId, mealDate, ct);
            await db.SaveChangesAsync(ct);
            if (mealDate == today)
            {
                await NotificationAutomation.CreateCalorieAlertIfNeededAsync(db, userId, mealDate, ct);
                var streak = await db.UserStreaks.SingleOrDefaultAsync(x => x.UserId == userId, ct);
                if (streak is not null && streak.CurrentStreakDays is 3 or 7 or 14 or 30)
                {
                    var title = $"{streak.CurrentStreakDays}-Day Streak Complete!";
                    await NotificationAutomation.CreateOnceAsync(
                        db, userId, "Streak", title,
                        "Fantastic! You are building great tracking habits.",
                        $"streak-complete:{mealDate:yyyy-MM-dd}:{streak.CurrentStreakDays}", ct);
                }
            }
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Results.Created($"/api/meals?date={mealDate:yyyy-MM-dd}", new { id = meal.MealId, mealId = meal.MealId, totalKcal = meal.TotalKcal });
        });

        member.MapPut("/meals/items/{id:int}", async (int id, UpdateMealItemRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var item = await db.MealItems.Include(x => x.Meal).SingleOrDefaultAsync(x => x.MealItemId == id && x.Meal!.UserId == userId, ct);
            if (item is null || item.Meal is null) return Results.NotFound();
            if (request.Servings is <= 0 || request.ServingGrams is <= 0 || request.Calories < 0 || request.Protein < 0 || request.Carbs < 0 || request.Fat < 0)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["item"] = ["Check the serving and nutrition values."] });
            var quantity = request.Servings ?? item.Quantity;
            item.FoodNameSnapshot = (request.Name ?? item.FoodNameSnapshot).Trim();
            item.Quantity = quantity; item.ServingWeightGSnapshot = request.ServingGrams ?? item.ServingWeightGSnapshot;
            item.PortionG = item.ServingWeightGSnapshot * quantity;
            item.CaloriesKcalSnapshot = request.Calories / quantity; item.ProteinGSnapshot = request.Protein / quantity;
            item.CarbsGSnapshot = request.Carbs / quantity; item.FatGSnapshot = request.Fat / quantity;
            if (!string.IsNullOrWhiteSpace(request.Meal) && (request.Meal is "Breakfast" or "Lunch" or "Dinner" or "Snacks")) item.Meal.MealType = request.Meal;
            item.Meal.UpdatedAt = DateTime.UtcNow;
            var date = item.Meal.MealDate;
            var mealId = item.MealId;
            var allItems = await db.MealItems.Where(x => x.MealId == mealId).ToListAsync(ct);
            item.Meal.TotalKcal = allItems.Sum(x => x.MealItemId == id ? request.Calories : x.CaloriesKcalSnapshot * x.Quantity);
            item.Meal.TotalProteinG = allItems.Sum(x => x.MealItemId == id ? request.Protein : x.ProteinGSnapshot * x.Quantity);
            item.Meal.TotalCarbsG = allItems.Sum(x => x.MealItemId == id ? request.Carbs : x.CarbsGSnapshot * x.Quantity);
            item.Meal.TotalFatG = allItems.Sum(x => x.MealItemId == id ? request.Fat : x.FatGSnapshot * x.Quantity);
            await db.SaveChangesAsync(ct);
            await ApiSupport.UpdateDailySummaryAsync(db, userId, date, ct); await db.SaveChangesAsync(ct);
            return Results.Ok(new { id = id, message = "Meal item updated." });
        });

        member.MapDelete("/meals/items/{id:int}", async (int id, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var item = await db.MealItems.Include(x => x.Meal).SingleOrDefaultAsync(x => x.MealItemId == id && x.Meal!.UserId == userId, ct);
            if (item is null || item.Meal is null) return Results.NotFound();
            var meal = item.Meal; var date = meal.MealDate;
            db.MealItems.Remove(item); await db.SaveChangesAsync(ct);
            var remaining = await db.MealItems.Where(x => x.MealId == meal.MealId).ToListAsync(ct);
            if (remaining.Count == 0)
            {
                // Update summary before removing the meal log so the summary reflects zero intake.
                await ApiSupport.UpdateDailySummaryAsync(db, userId, date, ct);
                await db.SaveChangesAsync(ct);
                db.MealLogs.Remove(meal);
            }
            else
            {
                meal.TotalKcal = remaining.Sum(x => x.CaloriesKcalSnapshot * x.Quantity);
                meal.TotalProteinG = remaining.Sum(x => x.ProteinGSnapshot * x.Quantity);
                meal.TotalCarbsG = remaining.Sum(x => x.CarbsGSnapshot * x.Quantity);
                meal.TotalFatG = remaining.Sum(x => x.FatGSnapshot * x.Quantity);
                await ApiSupport.UpdateDailySummaryAsync(db, userId, date, ct);
            }
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        member.MapGet("/activity", async (string? date, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (!DateOnly.TryParse(date, out var selectedDate)) selectedDate = DateOnly.FromDateTime(DateTime.UtcNow);
            var userId = principal.UserId();
            // Exercise logs only. Steps and movement breaks come from GET /wellness.
            var rows = await (from x in db.ExerciseLogs.AsNoTracking()
                              join t in db.ExerciseTypes.AsNoTracking() on x.ExerciseTypeId equals t.ExerciseTypeId
                              where x.UserId == userId && x.LogDate == selectedDate
                              orderby x.ExerciseId descending
                              select new
                              {
                                  id = x.ExerciseId.ToString(),
                                  storedType = t.TypeName,
                                  customActivityName = x.CustomActivityName,
                                  durationMinutes = x.DurationMin,
                                  estimatedCalories = x.EstimatedKcal,
                                  intensity = x.IntensityLevel,
                                  metValue = x.MetValue,
                                  date = x.LogDate.ToString("yyyy-MM-dd"),
                                  notes = x.Notes
                              }).ToListAsync(ct);
            // Older versions stored free-text activity names as global exercise types.
            // Normalize those legacy rows into the current per-user Other activity fields.
            var exercises = rows.Select(row =>
            {
                var canonicalType = ExerciseEstimator.CanonicalActivityName(row.storedType);
                var isLegacyCustomType = canonicalType == "Other" &&
                    !string.Equals(row.storedType, "Other", StringComparison.OrdinalIgnoreCase);
                return new
                {
                    id = row.id,
                    type = canonicalType,
                    customActivityName = row.customActivityName ?? (isLegacyCustomType ? row.storedType : null),
                    durationMinutes = row.durationMinutes,
                    estimatedCalories = row.estimatedCalories,
                    intensity = row.intensity,
                    metValue = row.metValue,
                    date = row.date,
                    notes = row.notes
                };
            }).ToList();
            return Results.Ok(exercises);
        });

        member.MapPost("/activity", async (ActivityRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (request.DurationMinutes <= 0 || request.DurationMinutes > 1440)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["durationMinutes"] = ["Enter a duration from 1 to 1,440 minutes."] });

            var requestedName = string.IsNullOrWhiteSpace(request.Type) ? "Walking" : request.Type.Trim();
            if (!ExerciseEstimator.TryResolveReference(requestedName, request.Intensity,
                    out var canonicalName, out var normalizedIntensity, out var metReference))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["intensity"] = ["Choose an effort level available for this activity."] });

            var customName = canonicalName == "Other" ? request.CustomActivityName?.Trim() : null;
            if (canonicalName == "Other" && string.IsNullOrWhiteSpace(customName))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["customActivityName"] = ["Enter the name of your activity when you choose Other."] });
            if (customName?.Length > 80)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["customActivityName"] = ["Activity name must be 80 characters or fewer."] });

            var timeZone = NotificationAutomation.ResolveTimeZone(request.TimeZone);
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, timeZone));
            if (!DateOnly.TryParse(request.Date, out var logDate)) logDate = today;
            var userId = principal.UserId();

            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var exerciseType = await db.ExerciseTypes.SingleOrDefaultAsync(x => x.TypeName == canonicalName, ct);
            if (exerciseType is null)
            {
                exerciseType = new ExerciseType { TypeName = canonicalName };
                db.ExerciseTypes.Add(exerciseType);
                await db.SaveChangesAsync(ct);
            }

            var latestWeightKg = await db.WeightLogs.AsNoTracking()
                .Where(x => x.UserId == userId)
                .OrderByDescending(x => x.LogDate)
                .ThenByDescending(x => x.WeightLogId)
                .Select(x => (decimal?)x.WeightKg)
                .FirstOrDefaultAsync(ct);
            var estimatedCalories = ExerciseEstimator.EstimateCalories(metReference, latestWeightKg, request.DurationMinutes);
            var note = request.Notes?.Trim();
            if (note?.Length > 200) note = note[..200];

            var row = new ExerciseLog
            {
                UserId = userId,
                LogDate = logDate,
                ExerciseTypeId = exerciseType.ExerciseTypeId,
                DurationMin = request.DurationMinutes,
                EstimatedKcal = estimatedCalories,
                IntensityLevel = normalizedIntensity,
                MetValue = metReference?.MetValue,
                CustomActivityName = customName,
                Status = "Completed",
                Notes = string.IsNullOrWhiteSpace(note) ? null : note
            };
            db.ExerciseLogs.Add(row);
            await db.SaveChangesAsync(ct);
            await NotificationAutomation.PrepareForUserAsync(db, userId, request.TimeZone, DateTime.UtcNow, ct);
            await transaction.CommitAsync(ct);
            return Results.Created($"/api/activity?date={logDate:yyyy-MM-dd}", new
            {
                id = row.ExerciseId,
                message = "Exercise saved.",
                estimatedCalories = row.EstimatedKcal,
                intensity = row.IntensityLevel,
                metValue = row.MetValue
            });
        });

        member.MapPut("/activity/{id:int}", async (int id, UpdateActivityRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (request.DurationMinutes <= 0 || request.DurationMinutes > 1440)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["durationMinutes"] = ["Enter a duration from 1 to 1,440 minutes."] });

            var userId = principal.UserId();
            var row = await db.ExerciseLogs.SingleOrDefaultAsync(x => x.ExerciseId == id && x.UserId == userId, ct);
            if (row is null) return Results.NotFound();

            var requestedName = string.IsNullOrWhiteSpace(request.Type) ? "Walking" : request.Type.Trim();
            if (!ExerciseEstimator.TryResolveReference(requestedName, request.Intensity,
                    out var canonicalName, out var normalizedIntensity, out var metReference))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["intensity"] = ["Choose an effort level available for this activity."] });

            var customName = canonicalName == "Other" ? request.CustomActivityName?.Trim() : null;
            if (canonicalName == "Other" && string.IsNullOrWhiteSpace(customName))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["customActivityName"] = ["Enter the name of your activity when you choose Other."] });
            if (customName?.Length > 80)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["customActivityName"] = ["Activity name must be 80 characters or fewer."] });

            var exerciseType = await db.ExerciseTypes.SingleOrDefaultAsync(x => x.TypeName == canonicalName, ct);
            if (exerciseType is null)
            {
                exerciseType = new ExerciseType { TypeName = canonicalName };
                db.ExerciseTypes.Add(exerciseType);
                await db.SaveChangesAsync(ct);
            }

            var latestWeightKg = await db.WeightLogs.AsNoTracking()
                .Where(x => x.UserId == userId)
                .OrderByDescending(x => x.LogDate)
                .ThenByDescending(x => x.WeightLogId)
                .Select(x => (decimal?)x.WeightKg)
                .FirstOrDefaultAsync(ct);
            var note = request.Notes?.Trim();
            if (note?.Length > 200) note = note[..200];

            row.ExerciseTypeId = exerciseType.ExerciseTypeId;
            row.DurationMin = request.DurationMinutes;
            row.IntensityLevel = normalizedIntensity;
            row.MetValue = metReference?.MetValue;
            row.CustomActivityName = customName;
            row.EstimatedKcal = ExerciseEstimator.EstimateCalories(metReference, latestWeightKg, request.DurationMinutes);
            row.Notes = string.IsNullOrWhiteSpace(note) ? null : note;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { message = "Exercise updated.", estimatedCalories = row.EstimatedKcal });
        });

        member.MapDelete("/activity/{id:int}", async (int id, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var row = await db.ExerciseLogs.SingleOrDefaultAsync(x => x.ExerciseId == id && x.UserId == userId, ct);
            if (row is null) return Results.NotFound();
            db.ExerciseLogs.Remove(row);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        member.MapGet("/notifications", async (string? timeZone, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            await NotificationAutomation.PrepareForUserAsync(db, userId, timeZone, DateTime.UtcNow, ct);
            var rows = await db.Notifications.AsNoTracking().Where(x => x.UserId == userId).OrderByDescending(x => x.SentAt).Take(100).Select(x => new
            {
                id = x.NotificationId.ToString(),
                kind = x.NotificationType == "Alert" ? "alert"
                    : x.NotificationType == "Water" ? "water"
                    : x.NotificationType == "Streak" ? "star"
                    : x.NotificationType == "Rest Day" ? "rest"
                    : "good",
                type = x.NotificationType,
                title = x.Title, body = x.Message,
                time = x.SentAt, unread = !x.IsRead, isRead = x.IsRead
            }).ToListAsync(ct);
            return Results.Ok(rows);
        });
        member.MapPatch("/notifications/{id:int}/read", async (int id, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var row = await db.Notifications.SingleOrDefaultAsync(x => x.NotificationId == id && x.UserId == principal.UserId(), ct);
            if (row is null) return Results.NotFound();
            if (!row.IsRead)
            {
                row.IsRead = true;
                row.ReadAt = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }
            return Results.NoContent();
        });
        member.MapDelete("/notifications/{id:int}", async (int id, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var row = await db.Notifications.SingleOrDefaultAsync(x => x.NotificationId == id && x.UserId == principal.UserId(), ct);
            if (row is null) return Results.NotFound();
            db.Notifications.Remove(row);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        member.MapGet("/wellness", async (string? date, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (!DateOnly.TryParse(date, out var selectedDate)) selectedDate = DateOnly.FromDateTime(DateTime.UtcNow);
            var row = await db.DailyLifestyleLogs.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == principal.UserId() && x.LogDate == selectedDate, ct);
            return Results.Ok(new { date = selectedDate.ToString("yyyy-MM-dd"), steps = row?.Steps ?? 0, stepGoal = row?.StepGoal ?? 8000,
                waterMl = (row?.HydrationGlasses ?? 0) * (row?.GlassSizeMl ?? 250), sleepMinutes = (int)Math.Round((row?.SleepHours ?? 0) * 60),
                movementBreaks = row?.MovementBreaksDone ?? 0, movementBreakGoal = row?.MovementBreakGoal ?? 6 });
        });
        member.MapPut("/wellness", async (WellnessRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var timeZone = NotificationAutomation.ResolveTimeZone(request.TimeZone);
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, timeZone));
            if (!DateOnly.TryParse(request.Date, out var selectedDate)) selectedDate = today;
            var userId = principal.UserId();
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var row = await db.DailyLifestyleLogs.SingleOrDefaultAsync(x => x.UserId == userId && x.LogDate == selectedDate, ct);
            if (row is null) { row = new DailyLifestyleLog { UserId = userId, LogDate = selectedDate, StepGoal = 8000, HydrationGoalGlasses = 8, GlassSizeMl = 250, MovementBreakGoal = 6, SleepGoalHours = 8 }; db.DailyLifestyleLogs.Add(row); }
            if (request.Steps.HasValue) row.Steps = Math.Max(0, request.Steps.Value);
            if (request.WaterMl.HasValue) { row.GlassSizeMl = 250; row.HydrationGlasses = Math.Max(0, (int)Math.Round(request.WaterMl.Value / 250d)); }
            if (request.SleepMinutes.HasValue) row.SleepHours = Math.Max(0, request.SleepMinutes.Value) / 60m;
            if (request.MovementBreaks.HasValue) row.MovementBreaksDone = Math.Max(0, request.MovementBreaks.Value);
            await db.SaveChangesAsync(ct);
            await NotificationAutomation.PrepareForUserAsync(db, userId, request.TimeZone, DateTime.UtcNow, ct);
            await transaction.CommitAsync(ct);
            return Results.Ok(new { date = selectedDate.ToString("yyyy-MM-dd"), steps = row.Steps ?? 0, stepGoal = row.StepGoal ?? 8000, waterMl = (row.HydrationGlasses ?? 0) * (row.GlassSizeMl ?? 250), sleepMinutes = (int)Math.Round((row.SleepHours ?? 0) * 60), movementBreaks = row.MovementBreaksDone ?? 0, movementBreakGoal = row.MovementBreakGoal ?? 6 });
        });

        member.MapGet("/preferences", async (ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var settings = await db.UserSettings.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == userId, ct) ?? new UserSettings();
            var reminderRows = await db.Reminders.AsNoTracking().Where(x => x.UserId == userId).ToListAsync(ct);
            bool Has(string name) => reminderRows.Any(x => x.ReminderName == name && x.IsEnabled);
            return Results.Ok(new
            {
                reminders = new { breakfast = Has("breakfast"), lunch = Has("lunch"), dinner = Has("dinner"), activity = Has("activity"), movement = Has("movement"), calorie = Has("calorie"), hydration = Has("water") },
                units = new { energy = settings.EnergyUnit, weight = settings.WeightUnit, height = settings.HeightUnit },
                appearance = new { theme = settings.AppearanceMode, text = settings.TextSize, contrast = settings.HigherContrast, reduced = settings.ReducedMotion },
                privacy = new { showEmailOnProfile = settings.ShowEmailOnProfile, includeMetricsInExport = settings.IncludeMetricsInExport }
            });
        });
        member.MapPut("/preferences", async (PreferencesRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            if (HasInvalidUnit(request.Units, "energy", ["kcal", "kJ"]) ||
                HasInvalidUnit(request.Units, "weight", ["kg", "lb"]) ||
                HasInvalidUnit(request.Units, "height", ["cm", "ft/in"]))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["units"] = ["Choose a supported energy, weight, and height unit."] });
            if (request.Targets is not null && !AreNutritionTargetsValid(request.Targets))
                return NutritionTargetValidationProblem();

            var userId = principal.UserId();
            var settings = await db.UserSettings.SingleOrDefaultAsync(x => x.UserId == userId, ct);
            if (settings is null) { settings = new UserSettings { UserId = userId }; db.UserSettings.Add(settings); }
            var units = request.Units ?? new Dictionary<string, string>();
            var appearance = request.Appearance ?? new Dictionary<string, JsonElement>();
            var privacy = request.Privacy ?? new Dictionary<string, bool>();
            settings.EnergyUnit = Allowed(units.GetValueOrDefault("energy"), ["kcal", "kJ"], settings.EnergyUnit);
            settings.WeightUnit = Allowed(units.GetValueOrDefault("weight"), ["kg", "lb"], settings.WeightUnit);
            settings.HeightUnit = Allowed(units.GetValueOrDefault("height"), ["cm", "ft/in"], settings.HeightUnit);
            settings.AppearanceMode = Allowed(ReadString(appearance, "theme"), ["Light", "Dark", "System"], settings.AppearanceMode);
            settings.TextSize = Allowed(ReadString(appearance, "text"), ["Default", "Large", "Larger"], settings.TextSize);
            settings.HigherContrast = ReadBool(appearance, "contrast", settings.HigherContrast);
            settings.ReducedMotion = ReadBool(appearance, "reduced", settings.ReducedMotion);
            settings.ShowEmailOnProfile = privacy.GetValueOrDefault("showEmailOnProfile", settings.ShowEmailOnProfile);
            settings.IncludeMetricsInExport = privacy.GetValueOrDefault("includeMetricsInExport", settings.IncludeMetricsInExport);
            settings.UpdatedAt = DateTime.UtcNow;
            NutritionTarget? savedTargets = null;
            if (request.Targets is { } targets)
            {
                savedTargets = await db.NutritionTargets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
                if (savedTargets is null)
                {
                    savedTargets = new NutritionTarget { UserId = userId };
                    db.NutritionTargets.Add(savedTargets);
                }
                savedTargets.DailyCalorieTargetKcal = targets.DailyCalorieTarget;
                savedTargets.ProteinTargetG = targets.ProteinTargetGrams;
                savedTargets.CarbsTargetG = targets.CarbohydrateTargetGrams;
                savedTargets.FatTargetG = targets.FatTargetGrams;
                savedTargets.UpdatedAt = DateTime.UtcNow;
            }
            if (request.Reminders is not null)
            {
                var names = new[] { "breakfast", "lunch", "dinner", "activity", "movement", "calorie", "water" };
                var rows = await db.Reminders.Where(x => x.UserId == userId).ToListAsync(ct);
                foreach (var name in names)
                {
                    var row = rows.SingleOrDefault(x => x.ReminderName == name);
                    if (row is null)
                    {
                        row = new Reminder
                        {
                            UserId = userId,
                            ReminderName = name,
                            ReminderCategory = name is "breakfast" or "lunch" or "dinner" ? "Meal"
                                : name == "calorie" ? "Calorie alert"
                                : name == "water" ? "Water"
                                : "Activity"
                        };
                        db.Reminders.Add(row);
                    }
                    row.IsEnabled = request.Reminders.GetValueOrDefault(name == "water" ? "hydration" : name);
                    if (row.ReminderTime is null)
                        row.ReminderTime = name switch
                        {
                            "breakfast" => new TimeOnly(8, 0),
                            "lunch" => new TimeOnly(12, 0),
                            "dinner" => new TimeOnly(19, 0),
                            "activity" => new TimeOnly(17, 0),
                            _ => null
                        };
                    if (name == "movement")
                    {
                        row.IntervalMinutes ??= 120;
                        row.WindowStart ??= new TimeOnly(9, 0);
                        row.WindowEnd ??= new TimeOnly(17, 0);
                    }
                    if (name == "water")
                    {
                        row.IntervalMinutes ??= 180;
                        row.WindowStart ??= new TimeOnly(10, 0);
                        row.WindowEnd ??= new TimeOnly(20, 0);
                    }
                }
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(new
            {
                message = "Preferences saved.",
                units = new { energy = settings.EnergyUnit, weight = settings.WeightUnit, height = settings.HeightUnit },
                targets = savedTargets is null ? null : new
                {
                    dailyCalorieTarget = savedTargets.DailyCalorieTargetKcal,
                    proteinTargetGrams = savedTargets.ProteinTargetG,
                    carbohydrateTargetGrams = savedTargets.CarbsTargetG,
                    fatTargetGrams = savedTargets.FatTargetG
                }
            });
        });

        member.MapGet("/progress", async (string? range, string? timeZone, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var zone = NotificationAutomation.ResolveTimeZone(timeZone);
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zone));
            var days = range?.ToLowerInvariant() switch { "month" => 30, "3months" or "3-months" => 90, _ => 7 };
            var from = today.AddDays(-(days - 1));
            var weights = await db.WeightLogs.AsNoTracking().Where(x => x.UserId == userId && x.LogDate >= from && x.LogDate <= today)
                .OrderBy(x => x.LogDate).ThenBy(x => x.WeightLogId).Select(x => new { date = x.LogDate.ToString("yyyy-MM-dd"), weightKg = x.WeightKg }).ToListAsync(ct);
            var summaries = await db.DailySummaries.AsNoTracking().Where(x => x.UserId == userId && x.SummaryDate >= from && x.SummaryDate <= today)
                .OrderBy(x => x.SummaryDate).Select(x => new { date = x.SummaryDate.ToString("yyyy-MM-dd"), consumedCalories = x.TotalKcal, targetCalories = x.TargetKcalSnapshot }).ToListAsync(ct);
            var macroValues = await db.MealItems.AsNoTracking().Where(x => x.Meal!.UserId == userId && x.Meal.MealDate >= from && x.Meal.MealDate <= today)
                .GroupBy(_ => 1).Select(g => new { protein = g.Sum(x => x.ProteinGSnapshot * x.Quantity), carbs = g.Sum(x => x.CarbsGSnapshot * x.Quantity), fat = g.Sum(x => x.FatGSnapshot * x.Quantity) }).SingleOrDefaultAsync(ct);
            var streak = await db.UserStreaks.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == userId, ct);
            var countDays = Math.Max(1, days);
            // Build exercise progress summary from the same date range.
            var exerciseLogs = await db.ExerciseLogs.AsNoTracking()
                .Where(x => x.UserId == userId && x.LogDate >= from && x.LogDate <= today)
                .Join(db.ExerciseTypes.AsNoTracking(), e => e.ExerciseTypeId, t => t.ExerciseTypeId,
                      (e, t) => new { e.LogDate, e.DurationMin, e.EstimatedKcal, e.CustomActivityName, TypeName = t.TypeName })
                .ToListAsync(ct);
            var totalExerciseMinutes = exerciseLogs.Sum(x => x.DurationMin);
            var totalExerciseCalories = exerciseLogs.Sum(x => x.EstimatedKcal ?? 0);
            var dailyExercise = exerciseLogs
                .GroupBy(x => x.LogDate)
                .OrderBy(g => g.Key)
                .Select(g => new
                {
                    date    = g.Key.ToString("yyyy-MM-dd"),
                    label   = g.Key.ToString("ddd"),
                    minutes = g.Sum(x => x.DurationMin)
                }).ToList();
            var typeBreakdown = exerciseLogs
                .GroupBy(x => x.CustomActivityName ?? x.TypeName)
                .Select(g => new { type = g.Key, minutes = g.Sum(x => x.DurationMin) })
                .OrderByDescending(x => x.minutes).ToList();
            var exerciseProgress = new
            {
                totalMinutes    = totalExerciseMinutes,
                sessions        = exerciseLogs.Count,
                estimatedCalories = totalExerciseCalories,
                estimatedSessionCount = exerciseLogs.Count(x => x.EstimatedKcal.HasValue && x.EstimatedKcal.Value > 0),
                unestimatedSessionCount = exerciseLogs.Count(x => !x.EstimatedKcal.HasValue || x.EstimatedKcal.Value <= 0),
                goalMinutes     = 0,   // no exercise goal stored yet — placeholder
                daily           = dailyExercise,
                breakdown       = typeBreakdown
            };

            return Results.Ok(new
            {
                weightTrend = weights.Select(x => new { x.date, x.weightKg, label = DateOnly.Parse(x.date).ToString("ddd") }),
                calorieAdherence = summaries.Select(x => new { x.date, x.consumedCalories, targetCalories = x.targetCalories ?? 0, label = DateOnly.Parse(x.date).ToString("ddd") }),
                averageMacros = macroValues is null ? null : new { proteinGrams = Math.Round(macroValues.protein / countDays, 1), carbohydrateGrams = Math.Round(macroValues.carbs / countDays, 1), fatGrams = Math.Round(macroValues.fat / countDays, 1) },
                streakDays = streak?.CurrentStreakDays ?? 0, longestStreakDays = streak?.LongestStreakDays ?? 0,
                exerciseProgress
            });
        });

        member.MapPost("/feedback", async (FeedbackRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var topic = (request.Topic ?? "General feedback").Trim(); var message = (request.Message ?? "").Trim();
            if (topic.Length is < 2 or > 60 || message.Length is < 2 or > 4000)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["feedback"] = ["Enter a topic and a message between 2 and 4,000 characters."] });
            var row = new Feedback { UserId = principal.UserId(), Topic = topic, Message = message };
            db.Feedback.Add(row); await db.SaveChangesAsync(ct);
            return Results.Created($"/api/feedback/{row.FeedbackId}", new { id = row.FeedbackId, message = "Feedback submitted." });
        });

        member.MapPost("/privacy/delete-account", async (DeleteAccountRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            const string requiredConfirmation = "DELETE MY ACCOUNT";
            var confirmation = request.ConfirmationText?.Trim();
            if (!string.Equals(confirmation, requiredConfirmation, StringComparison.OrdinalIgnoreCase))
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["confirmationText"] = [$"Type {requiredConfirmation} exactly to confirm account deletion."]
                });

            var currentPassword = request.CurrentPassword ?? string.Empty;
            if (string.IsNullOrWhiteSpace(currentPassword) || Encoding.UTF8.GetByteCount(currentPassword) > 72)
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    ["currentPassword"] = ["Enter your current password (maximum 72 UTF-8 bytes)."]
                });

            var userId = principal.UserId();
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var account = await db.UserAccounts.AsNoTracking()
                .SingleOrDefaultAsync(x => x.UserId == userId && x.IsActive, ct);
            if (account is null)
                return Results.NotFound(new { message = "This account no longer exists." });

            // The current project uses email/password authentication. Re-authenticate the
            // account owner in addition to requiring the explicit typed confirmation phrase.
            if (!string.Equals(account.AuthProvider, "Email", StringComparison.OrdinalIgnoreCase))
                return Results.Conflict(new { message = "Re-authentication for this sign-in provider is not available in this build." });

            if (!BCrypt.Net.BCrypt.Verify(currentPassword, account.PasswordHash))
                // 403 keeps the valid signed-in session intact so the user can retry the password.
                return Results.Json(new { code = "INVALID_CURRENT_PASSWORD", message = "Your current password is incorrect." }, statusCode: StatusCodes.Status403Forbidden);

            // Record the Food IDs referenced by this account before deleting its meal and
            // scan rows. FOOD is a shared catalogue without an owner column in this schema.
            var accountFoodIds = await db.MealItems
                .Where(item => item.Meal != null && item.Meal.UserId == userId)
                .Select(item => item.FoodId)
                .Union(
                    from detected in db.ScanDetectedFoods
                    join scan in db.MealScans on detected.ScanId equals scan.ScanId
                    where scan.UserId == userId
                    select detected.FoodId)
                .Distinct()
                .ToListAsync(ct);

            // SQL Server has MEAL_LOG.scan_id -> MEAL_SCAN configured as NO ACTION to
            // avoid multiple cascade paths. Delete user-owned meal rows first (their items
            // cascade), then scans (their detected-food rows cascade), before deleting USER_ACCOUNT.
            await db.MealLogs.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            await db.MealScans.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);

            // Remove only this account's now-unreferenced AI Estimate / User entry foods.
            // Keep any catalogue item still referenced by another account, and never delete
            // seeded/shared Manual, Demo, or PhilFCT catalogue rows.
            if (accountFoodIds.Count > 0)
            {
                await db.Foods
                    .Where(food => accountFoodIds.Contains(food.FoodId)
                        && (food.DataSource == "AI Estimate" || food.DataSource == "User entry")
                        && !db.MealItems.Any(item => item.FoodId == food.FoodId)
                        && !db.ScanDetectedFoods.Any(detected => detected.FoodId == food.FoodId))
                    .ExecuteDeleteAsync(ct);
            }

            var deletedAccounts = await db.UserAccounts.Where(x => x.UserId == userId).ExecuteDeleteAsync(ct);
            if (deletedAccounts != 1)
            {
                await transaction.RollbackAsync(ct);
                return Results.Conflict(new { message = "The account could not be deleted. No account data was committed as deleted." });
            }

            await transaction.CommitAsync(ct);
            return Results.Ok(new
            {
                message = "Your OptiPath account and associated personal records were permanently deleted from the active database."
            });
        }).RequireRateLimiting("SensitiveAuth");

        member.MapGet("/privacy/data-export", async (ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var account = await db.UserAccounts.AsNoTracking().SingleAsync(x => x.UserId == userId, ct);
            var settings = await db.UserSettings.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == userId, ct);
            var includeMetrics = settings?.IncludeMetricsInExport ?? false;
            var profileNode = JsonSerializer.SerializeToNode(
                await ApiSupport.ProfileDtoAsync(db, account, ct),
                new JsonSerializerOptions(JsonSerializerDefaults.Web)) as JsonObject;
            if (!includeMetrics && profileNode is not null)
            {
                // The export preference applies to current profile measurements as well as histories.
                foreach (var field in new[] { "heightCm", "weightKg", "bmi", "tdeeKcal", "activityLevel" })
                    profileNode.Remove(field);
            }
            var meals = await db.MealLogs.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.MealDate)
                .Select(x => new
                {
                    x.MealId,
                    x.UserId,
                    x.ScanId,
                    x.MealDate,
                    x.MealType,
                    x.TotalKcal,
                    x.TotalProteinG,
                    x.TotalCarbsG,
                    x.TotalFatG,
                    x.Notes,
                    x.CreatedAt,
                    x.UpdatedAt,
                    Items = x.Items.Select(item => new
                    {
                        item.MealItemId,
                        item.MealId,
                        item.FoodId,
                        item.Quantity,
                        item.PortionG,
                        item.FoodNameSnapshot,
                        item.ServingWeightGSnapshot,
                        item.CaloriesKcalSnapshot,
                        item.ProteinGSnapshot,
                        item.CarbsGSnapshot,
                        item.FatGSnapshot
                    }).ToList()
                }).ToListAsync(ct);
            var targets = await db.NutritionTargets.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == userId, ct);
            var reminders = await db.Reminders.AsNoTracking().Where(x => x.UserId == userId).ToListAsync(ct);
            var notifications = await db.Notifications.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.SentAt).ToListAsync(ct);
            var feedback = await db.Feedback.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.SubmittedAt).ToListAsync(ct);
            var requests = await db.DataRequests.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.RequestedAt).ToListAsync(ct);
            var weights = includeMetrics ? await db.WeightLogs.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.LogDate).ToListAsync(ct) : null;
            var lifestyle = includeMetrics ? await db.DailyLifestyleLogs.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.LogDate).ToListAsync(ct) : null;
            var exercises = includeMetrics ? await db.ExerciseLogs.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.LogDate).ToListAsync(ct) : null;
            var dailySummaries = includeMetrics ? await db.DailySummaries.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.SummaryDate).ToListAsync(ct) : null;
            var progressSummaries = includeMetrics ? await db.ProgressSummaries.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.PeriodStart).ToListAsync(ct) : null;
            var scans = await db.MealScans.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.ScannedAt).Select(x => new { x.ScanId, x.ImageSource, x.ScanStatus, x.Provider, x.ScannedAt, x.ErrorMessage }).ToListAsync(ct);
            var scanIds = scans.Select(x => x.ScanId).ToArray();
            var detectedFoods = await db.ScanDetectedFoods.AsNoTracking().Where(x => scanIds.Contains(x.ScanId)).ToListAsync(ct);
            var export = new { exportedAtUtc = DateTime.UtcNow, profile = profileNode, nutritionTargets = targets, settings, reminders, notifications, meals, scans, detectedFoods, exerciseLogs = exercises, dailySummaries, progressSummaries, feedback, dataRequests = requests, includeMetricsInExport = includeMetrics, weightHistory = weights, dailyLifestyle = lifestyle };
            return Results.File(JsonSerializer.SerializeToUtf8Bytes(export, new JsonSerializerOptions(JsonSerializerDefaults.Web) { WriteIndented = true }), "application/json", $"optipath-data-{DateTime.UtcNow:yyyyMMdd}.json");
        });

        return api;
    }

    private static string? ProfilePhotoContentType(string extension) => extension switch
    {
        ".jpg" or ".jpeg" => "image/jpeg",
        ".png" => "image/png",
        ".webp" => "image/webp",
        _ => null
    };

    private static bool HasProfilePhotoSignature(byte[] header, int length, string extension) => extension switch
    {
        ".jpg" or ".jpeg" => length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
        ".png" => length >= 8 && header.AsSpan(0, 8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
        ".webp" => length >= 12 && header.AsSpan(0, 4).SequenceEqual("RIFF"u8) && header.AsSpan(8, 4).SequenceEqual("WEBP"u8),
        _ => false
    };

    private static bool TryGetProfilePhotoPath(string? fileName, int userId, string contentRootPath, out string photoPath, out string contentType)
    {
        photoPath = "";
        contentType = "";
        if (string.IsNullOrWhiteSpace(fileName) || Path.GetFileName(fileName) != fileName) return false;
        var type = ProfilePhotoContentType(Path.GetExtension(fileName).ToLowerInvariant());
        if (type is null) return false;
        photoPath = Path.Combine(contentRootPath, "App_Data", "profile-pictures", userId.ToString(), fileName);
        contentType = type;
        return true;
    }

    private static void TryDeleteProfilePhoto(string photoPath, ILogger logger, int userId)
    {
        try
        {
            if (File.Exists(photoPath)) File.Delete(photoPath);
        }
        catch (IOException ex)
        {
            logger.LogWarning(ex, "Unable to remove a profile picture file for user {UserId}.", userId);
        }
        catch (UnauthorizedAccessException ex)
        {
            logger.LogWarning(ex, "Unable to remove a profile picture file for user {UserId}.", userId);
        }
    }

    private static bool AreNutritionTargetsValid(NutritionTargetRequest request) =>
        request.DailyCalorieTarget is >= 0 and <= 10000 &&
        request.ProteinTargetGrams is >= 0 and <= 1000 &&
        request.CarbohydrateTargetGrams is >= 0 and <= 2000 &&
        request.FatTargetGrams is >= 0 and <= 1000;
    private static bool HasInvalidUnit(Dictionary<string, string>? units, string key, string[] allowed) =>
        units is not null && units.TryGetValue(key, out var value) && !allowed.Contains(value);
    private static IResult NutritionTargetValidationProblem() => Results.ValidationProblem(new Dictionary<string, string[]>
    {
        ["targets"] = ["Targets must be within the supported ranges: calories 0-10,000; protein/fat 0-1,000 g; carbohydrates 0-2,000 g."]
    });
    private static string Allowed(string? value, string[] allowed, string fallback) => value is not null && allowed.Contains(value) ? value : fallback;
    private static string? ReadString(Dictionary<string, JsonElement> values, string key) => values.TryGetValue(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
    private static bool ReadBool(Dictionary<string, JsonElement> values, string key, bool fallback) => values.TryGetValue(key, out var value) && value.ValueKind is JsonValueKind.True or JsonValueKind.False ? value.GetBoolean() : fallback;
}
