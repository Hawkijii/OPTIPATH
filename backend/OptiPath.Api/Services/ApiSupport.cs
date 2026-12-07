using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;
using OptiPath.Api.Domain;

namespace OptiPath.Api.Services;

public static class ApiSupport
{
    public static int UserId(this ClaimsPrincipal principal)
    {
        var value = principal.FindFirstValue("sub");
        return int.TryParse(value, out var id) ? id : throw new UnauthorizedAccessException("The access token does not contain a valid user ID.");
    }

    public static string HashSecret(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    public static string HashVerificationCode(string code) => BCrypt.Net.BCrypt.HashPassword(code, 12);

    public static bool VerifyVerificationCode(string? storedHash, string suppliedCode)
    {
        if (string.IsNullOrWhiteSpace(storedHash)) return false;
        try { return BCrypt.Net.BCrypt.Verify(suppliedCode, storedHash); }
        catch { return false; }
    }


    public static void UpdateDerivedMetrics(UserProfile profile, decimal? weightKg)
    {
        if (!weightKg.HasValue || weightKg.Value <= 0 || profile.HeightCm <= 0)
        {
            profile.Bmi = null;
            profile.TdeeKcal = null;
            return;
        }
        var heightM = profile.HeightCm / 100m;
        profile.Bmi = profile.Age >= 18 ? Math.Round(weightKg.Value / (heightM * heightM), 2) : null;
        if (profile.Age is < 18 or > 78 || profile.Sex is not ("Male" or "Female"))
        {
            profile.TdeeKcal = null;
            return;
        }
        var activityName = profile.ActivityLevel.Replace(" ", "", StringComparison.Ordinal).ToLowerInvariant();
        var activity = activityName switch
        {
            "sedentary" => 1.2m,
            "light" or "lightlyactive" => 1.375m,
            "moderate" => 1.55m,
            "active" or "veryactive" => 1.725m,
            "extremelyactive" => 1.9m,
            _ => 1.55m
        };
        var bmr = (10m * weightKg.Value) + (6.25m * profile.HeightCm) - (5m * profile.Age) + (profile.Sex == "Male" ? 5m : -161m);
        profile.TdeeKcal = (int)Math.Round(bmr * activity, MidpointRounding.AwayFromZero);
    }

    public static async Task<int> ResolveGoalIdAsync(AppDbContext db, string? goalName, CancellationToken ct)
    {
        var requested = string.IsNullOrWhiteSpace(goalName) ? "Maintain" : goalName.Trim();
        var goal = await db.Goals.SingleOrDefaultAsync(x => x.GoalName == requested, ct)
            ?? await db.Goals.SingleOrDefaultAsync(x => x.GoalName == "Maintain", ct);
        return goal?.GoalId ?? throw new InvalidOperationException("GOAL lookup rows are missing. Execute the database seed section first.");
    }

    public static async Task ReplaceDietPreferencesAsync(AppDbContext db, int profileId, IEnumerable<string>? names, CancellationToken ct)
    {
        var existing = await db.UserDietPreferences.Where(x => x.ProfileId == profileId).ToListAsync(ct);
        db.UserDietPreferences.RemoveRange(existing);
        var requested = (names ?? []).Select(x => x.Trim()).Where(x => x.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var styles = await db.DietStyles.Where(x => requested.Contains(x.DietName)).ToListAsync(ct);
        foreach (var style in styles) db.UserDietPreferences.Add(new UserDietPreference { ProfileId = profileId, DietStyleId = style.DietStyleId });
    }

    public static async Task<object> ProfileDtoAsync(AppDbContext db, UserAccount account, CancellationToken ct)
    {
        var profile = await db.UserProfiles.Include(x => x.Goal).Include(x => x.DietPreferences).ThenInclude(x => x.DietStyle)
            .SingleOrDefaultAsync(x => x.UserId == account.UserId, ct);
        if (profile is null) return new { id = account.UserId, userId = account.UserId, email = account.Email, fullName = "" };
        var latestWeight = await db.WeightLogs.Where(x => x.UserId == account.UserId).OrderByDescending(x => x.LogDate).ThenByDescending(x => x.WeightLogId).Select(x => (decimal?)x.WeightKg).FirstOrDefaultAsync(ct);
        return new
        {
            id = account.UserId, userId = account.UserId, email = account.Email,
            fullName = profile.FullName, firstName = profile.FullName.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "",
            lastName = string.Join(" ", profile.FullName.Split(' ', StringSplitOptions.RemoveEmptyEntries).Skip(1)),
            age = profile.Age, sex = profile.Sex, heightCm = profile.HeightCm, weightKg = latestWeight,
            bmi = profile.Bmi, tdeeKcal = profile.TdeeKcal, activityLevel = profile.ActivityLevel,
            goal = profile.Goal?.GoalName ?? "Maintain", goalType = profile.Goal?.GoalName ?? "Maintain",
            dietPreferences = profile.DietPreferences.Where(x => x.DietStyle != null).Select(x => x.DietStyle!.DietName).ToArray(),
            allergies = profile.AllergiesRestrictions, profilePhoto = profile.ProfilePhoto
        };
    }

    public static async Task UpdateDailySummaryAsync(AppDbContext db, int userId, DateOnly date, CancellationToken ct)
    {
        var totals = await db.MealItems.Where(x => x.Meal!.UserId == userId && x.Meal.MealDate == date)
            .GroupBy(_ => 1).Select(g => new
            {
                Calories = g.Sum(x => x.CaloriesKcalSnapshot * x.Quantity),
                Protein = g.Sum(x => x.ProteinGSnapshot * x.Quantity),
                Carbs = g.Sum(x => x.CarbsGSnapshot * x.Quantity),
                Fat = g.Sum(x => x.FatGSnapshot * x.Quantity)
            }).SingleOrDefaultAsync(ct);
        var target = await db.NutritionTargets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        var kcal = totals?.Calories ?? 0m;
        var row = await db.DailySummaries.SingleOrDefaultAsync(x => x.UserId == userId && x.SummaryDate == date, ct);
        if (row is null) { row = new DailySummary { UserId = userId, SummaryDate = date }; db.DailySummaries.Add(row); }
        row.TotalKcal = kcal;
        row.TotalProteinG = totals?.Protein ?? 0m;
        row.TotalCarbsG = totals?.Carbs ?? 0m;
        row.TotalFatG = totals?.Fat ?? 0m;
        row.TargetKcalSnapshot = target?.DailyCalorieTargetKcal;
        row.IsOverTarget = target is not null && target.DailyCalorieTargetKcal > 0 && kcal > target.DailyCalorieTargetKcal;
        row.AdherenceStatus = target is null || target.DailyCalorieTargetKcal <= 0 ? null : row.IsOverTarget ? "Above target" : "On target";
    }

    public static async Task UpdateStreakAsync(AppDbContext db, int userId, DateOnly date, CancellationToken ct)
    {
        var streak = await db.UserStreaks.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (streak is null) { streak = new UserStreak { UserId = userId }; db.UserStreaks.Add(streak); }
        if (streak.LastStreakDate.HasValue && date <= streak.LastStreakDate.Value) return;
        if (streak.LastStreakDate == date.AddDays(-1)) streak.CurrentStreakDays++;
        else streak.CurrentStreakDays = 1;
        streak.LongestStreakDays = Math.Max(streak.LongestStreakDays, streak.CurrentStreakDays);
        streak.LastStreakDate = date;
        streak.UpdatedAt = DateTime.UtcNow;
    }
}
