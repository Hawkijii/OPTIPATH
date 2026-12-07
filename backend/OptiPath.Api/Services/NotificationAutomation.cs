using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;
using OptiPath.Api.Domain;

namespace OptiPath.Api.Services;

public static class NotificationAutomation
{
    private static readonly (string Name, TimeOnly Time)[] ReminderDefaults =
    [
        ("breakfast", new TimeOnly(8, 0)),
        ("lunch", new TimeOnly(12, 0)),
        ("dinner", new TimeOnly(19, 0)),
        ("activity", new TimeOnly(17, 0))
    ];

    public static TimeZoneInfo ResolveTimeZone(string? requested)
    {
        if (!string.IsNullOrWhiteSpace(requested) && requested.Length <= 64)
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(requested); }
            catch (TimeZoneNotFoundException) { }
            catch (InvalidTimeZoneException) { }
        }

        try { return TimeZoneInfo.FindSystemTimeZoneById("Asia/Manila"); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.FindSystemTimeZoneById("Singapore Standard Time"); }
    }

    public static async Task PrepareForUserAsync(
        AppDbContext db,
        int userId,
        string? requestedTimeZone,
        DateTime utcNow,
        CancellationToken ct)
    {
        var timeZone = ResolveTimeZone(requestedTimeZone);
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utcNow, DateTimeKind.Utc), timeZone);
        var today = DateOnly.FromDateTime(localNow);

        await ReconcileStreakAsync(db, userId, today, ct);
        await CreateCalorieAlertIfNeededAsync(db, userId, today, ct);
        await CreateDueRemindersAsync(db, userId, today, TimeOnly.FromDateTime(localNow), ct);
    }

    public static async Task ReconcileStreakAsync(AppDbContext db, int userId, DateOnly today, CancellationToken ct)
    {
        var streak = await db.UserStreaks.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (streak?.LastStreakDate is not DateOnly lastDate ||
            streak.CurrentStreakDays <= 0 ||
            lastDate >= today.AddDays(-1))
            return;

        var activityDates = await db.MealLogs.AsNoTracking()
            .Where(x => x.UserId == userId && x.MealDate > lastDate && x.MealDate <= today)
            .Select(x => x.MealDate)
            .Distinct()
            .OrderBy(x => x)
            .ToListAsync(ct);

        if (activityDates.Count == 0)
        {
            await CreateOnceAsync(
                db, userId, "Streak", "Your streak has ended",
                $"You missed your daily logging goal and your {streak.CurrentStreakDays}-day streak has ended. Start again today and build your progress back.",
                $"streak-lost:{lastDate:yyyy-MM-dd}:{streak.CurrentStreakDays}", ct);
            streak.CurrentStreakDays = 0;
            streak.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            return;
        }

        var firstDate = activityDates[0];
        if (firstDate > lastDate.AddDays(1))
        {
            await CreateOnceAsync(
                db, userId, "Streak", "Your streak has ended",
                $"You missed your daily logging goal and your {streak.CurrentStreakDays}-day streak has ended. Start again today and build your progress back.",
                $"streak-lost:{lastDate:yyyy-MM-dd}:{streak.CurrentStreakDays}", ct);
        }

        var runningDays = streak.CurrentStreakDays;
        var previousDate = lastDate;
        foreach (var activityDate in activityDates)
        {
            runningDays = activityDate == previousDate.AddDays(1) ? runningDays + 1 : 1;
            previousDate = activityDate;
        }

        streak.CurrentStreakDays = runningDays;
        streak.LongestStreakDays = Math.Max(streak.LongestStreakDays, runningDays);
        streak.LastStreakDate = previousDate;
        streak.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    public static async Task CreateCalorieAlertIfNeededAsync(
        AppDbContext db,
        int userId,
        DateOnly date,
        CancellationToken ct)
    {
        var enabled = await db.Reminders.AsNoTracking()
            .AnyAsync(x => x.UserId == userId && x.ReminderName == "calorie" && x.IsEnabled, ct);
        if (!enabled) return;

        var target = await db.NutritionTargets.AsNoTracking()
            .Where(x => x.UserId == userId)
            .Select(x => (int?)x.DailyCalorieTargetKcal)
            .SingleOrDefaultAsync(ct);
        if (target is not > 0) return;

        var calories = await db.MealItems.AsNoTracking()
            .Where(x => x.Meal!.UserId == userId && x.Meal.MealDate == date)
            .SumAsync(x => (decimal?)(x.CaloriesKcalSnapshot * x.Quantity), ct) ?? 0m;
        if (calories <= target.Value) return;

        await CreateOnceAsync(
            db, userId, "Alert", "Calorie target exceeded",
            $"Your intake reached {decimal.Round(calories):N0} kcal, exceeding your {target.Value:N0} kcal daily target.",
            $"calorie-over:{date:yyyy-MM-dd}", ct);
    }

    private static async Task CreateDueRemindersAsync(
        AppDbContext db,
        int userId,
        DateOnly today,
        TimeOnly localTime,
        CancellationToken ct)
    {
        var reminders = await db.Reminders.AsNoTracking()
            .Where(x => x.UserId == userId && x.IsEnabled)
            .ToListAsync(ct);
        if (reminders.Count == 0) return;

        foreach (var reminder in reminders)
        {
            var name = reminder.ReminderName.ToLowerInvariant();
            if (name is "breakfast" or "lunch" or "dinner")
            {
                var dueAt = reminder.ReminderTime ?? ReminderDefaults.First(x => x.Name == name).Time;
                if (localTime < dueAt) continue;

                var mealType = name switch
                {
                    "breakfast" => "Breakfast",
                    "lunch" => "Lunch",
                    _ => "Dinner"
                };
                var alreadyLogged = await db.MealLogs.AsNoTracking()
                    .AnyAsync(x => x.UserId == userId && x.MealDate == today && x.MealType == mealType, ct);
                if (!alreadyLogged)
                    await CreateOnceAsync(db, userId, "Reminder", $"Time for {name}!",
                        "Log your meal to stay consistent with your goals.",
                        $"meal-reminder:{name}:{today:yyyy-MM-dd}", ct);
            }
            else if (name == "activity")
            {
                var dueAt = reminder.ReminderTime ?? new TimeOnly(17, 0);
                if (localTime < dueAt) continue;
                var hasExercise = await db.ExerciseLogs.AsNoTracking()
                    .AnyAsync(x => x.UserId == userId && x.LogDate == today, ct);
                if (!hasExercise)
                    await CreateOnceAsync(db, userId, "Reminder", "Time to move",
                        "You have not logged exercise today. Add an activity if you completed one.",
                        $"activity-reminder:{today:yyyy-MM-dd}", ct);
            }
            else if (name == "movement")
            {
                var start = reminder.WindowStart ?? new TimeOnly(9, 0);
                var end = reminder.WindowEnd ?? new TimeOnly(17, 0);
                var interval = reminder.IntervalMinutes ?? 120;
                if (interval <= 0 || localTime < start || localTime > end) continue;

                var lifestyle = await db.DailyLifestyleLogs.AsNoTracking()
                    .SingleOrDefaultAsync(x => x.UserId == userId && x.LogDate == today, ct);
                if (lifestyle is null || (lifestyle.MovementBreaksDone ?? 0) >= (lifestyle.MovementBreakGoal ?? 6)) continue;

                var slot = (int)((localTime.ToTimeSpan() - start.ToTimeSpan()).TotalMinutes / interval);
                await CreateOnceAsync(db, userId, "Reminder", "Take a movement break",
                    $"You have completed {lifestyle.MovementBreaksDone ?? 0} of {lifestyle.MovementBreakGoal ?? 6} movement breaks today.",
                    $"movement-reminder:{today:yyyy-MM-dd}:{slot}", ct);
            }
            else if (name == "water")
            {
                var start = reminder.WindowStart ?? new TimeOnly(10, 0);
                var end = reminder.WindowEnd ?? new TimeOnly(20, 0);
                var interval = reminder.IntervalMinutes ?? 180;
                if (interval <= 0 || localTime < start || localTime > end) continue;

                var lifestyle = await db.DailyLifestyleLogs.AsNoTracking()
                    .SingleOrDefaultAsync(x => x.UserId == userId && x.LogDate == today, ct);
                if (lifestyle is null || (lifestyle.HydrationGlasses ?? 0) >= (lifestyle.HydrationGoalGlasses ?? 0)) continue;

                var slot = (int)((localTime.ToTimeSpan() - start.ToTimeSpan()).TotalMinutes / interval);
                var remaining = (lifestyle.HydrationGoalGlasses ?? 0) - (lifestyle.HydrationGlasses ?? 0);
                await CreateOnceAsync(db, userId, "Water", "Don't forget to hydrate!",
                    $"You still have {remaining} glass{(remaining == 1 ? "" : "es")} of water to drink today.",
                    $"water-reminder:{today:yyyy-MM-dd}:{slot}", ct);
            }
        }
    }

    public static async Task CreateOnceAsync(
        AppDbContext db,
        int userId,
        string type,
        string title,
        string message,
        string eventKey,
        CancellationToken ct)
    {
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            IF NOT EXISTS (
                SELECT 1 FROM dbo.NOTIFICATION WITH (UPDLOCK, HOLDLOCK)
                WHERE user_id = {userId} AND event_key = {eventKey}
            )
            BEGIN
                INSERT INTO dbo.NOTIFICATION
                    (user_id, notification_type, title, message, sent_at, is_read, read_at, event_key)
                VALUES
                    ({userId}, {type}, {title}, {message}, SYSUTCDATETIME(), 0, NULL, {eventKey});
            END
            """, ct);
    }
}
