using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Domain;

namespace OptiPath.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<UserAccount> UserAccounts => Set<UserAccount>();
    public DbSet<Goal> Goals => Set<Goal>();
    public DbSet<DietStyle> DietStyles => Set<DietStyle>();
    public DbSet<ExerciseType> ExerciseTypes => Set<ExerciseType>();
    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<UserDietPreference> UserDietPreferences => Set<UserDietPreference>();
    public DbSet<NutritionTarget> NutritionTargets => Set<NutritionTarget>();
    public DbSet<UserSettings> UserSettings => Set<UserSettings>();
    public DbSet<Reminder> Reminders => Set<Reminder>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<PasswordResetCode> PasswordResetCodes => Set<PasswordResetCode>();
    public DbSet<EmailVerificationCode> EmailVerificationCodes => Set<EmailVerificationCode>();
    public DbSet<Feedback> Feedback => Set<Feedback>();
    public DbSet<DataRequest> DataRequests => Set<DataRequest>();
    public DbSet<Food> Foods => Set<Food>();
    public DbSet<MealScan> MealScans => Set<MealScan>();
    public DbSet<MealLog> MealLogs => Set<MealLog>();
    public DbSet<MealItem> MealItems => Set<MealItem>();
    public DbSet<ScanDetectedFood> ScanDetectedFoods => Set<ScanDetectedFood>();
    public DbSet<ExerciseLog> ExerciseLogs => Set<ExerciseLog>();
    public DbSet<DailyLifestyleLog> DailyLifestyleLogs => Set<DailyLifestyleLog>();
    public DbSet<WeightLog> WeightLogs => Set<WeightLog>();
    public DbSet<DailySummary> DailySummaries => Set<DailySummary>();
    public DbSet<ProgressSummary> ProgressSummaries => Set<ProgressSummary>();
    public DbSet<UserStreak> UserStreaks => Set<UserStreak>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Keep the SQL names from the team's ERD. All CLR properties are mapped to snake_case columns.
        MapTable<UserAccount>(modelBuilder, "USER_ACCOUNT", nameof(UserAccount.UserId));
        MapTable<Goal>(modelBuilder, "GOAL", nameof(Goal.GoalId));
        MapTable<DietStyle>(modelBuilder, "DIET_STYLE", nameof(DietStyle.DietStyleId));
        MapTable<ExerciseType>(modelBuilder, "EXERCISE_TYPE", nameof(ExerciseType.ExerciseTypeId));
        MapTable<UserProfile>(modelBuilder, "USER_PROFILE", nameof(UserProfile.ProfileId));
        MapTable<NutritionTarget>(modelBuilder, "NUTRITION_TARGET", nameof(NutritionTarget.TargetId));
        MapTable<UserSettings>(modelBuilder, "USER_SETTINGS", nameof(global::OptiPath.Api.Domain.UserSettings.SettingsId));
        MapTable<Reminder>(modelBuilder, "REMINDER", nameof(Reminder.ReminderId));
        MapTable<Notification>(modelBuilder, "NOTIFICATION", nameof(Notification.NotificationId));
        MapTable<PasswordResetCode>(modelBuilder, "PASSWORD_RESET_CODE", nameof(PasswordResetCode.ResetId));
        MapTable<EmailVerificationCode>(modelBuilder, "EMAIL_VERIFICATION_CODE", nameof(EmailVerificationCode.EmailVerificationId));
        MapTable<Feedback>(modelBuilder, "FEEDBACK", nameof(global::OptiPath.Api.Domain.Feedback.FeedbackId));
        MapTable<DataRequest>(modelBuilder, "DATA_REQUEST", nameof(DataRequest.RequestId));
        MapTable<Food>(modelBuilder, "FOOD", nameof(Food.FoodId));
        MapTable<MealScan>(modelBuilder, "MEAL_SCAN", nameof(MealScan.ScanId));
        MapTable<MealLog>(modelBuilder, "MEAL_LOG", nameof(MealLog.MealId));
        MapTable<MealItem>(modelBuilder, "MEAL_ITEM", nameof(MealItem.MealItemId));
        MapTable<ScanDetectedFood>(modelBuilder, "SCAN_DETECTED_FOOD", nameof(ScanDetectedFood.DetectedId));
        MapTable<ExerciseLog>(modelBuilder, "EXERCISE_LOG", nameof(ExerciseLog.ExerciseId));
        MapTable<DailyLifestyleLog>(modelBuilder, "DAILY_LIFESTYLE_LOG", nameof(DailyLifestyleLog.LifestyleId));
        MapTable<WeightLog>(modelBuilder, "WEIGHT_LOG", nameof(WeightLog.WeightLogId));
        MapTable<DailySummary>(modelBuilder, "DAILY_SUMMARY", nameof(DailySummary.SummaryId));
        MapTable<ProgressSummary>(modelBuilder, "PROGRESS_SUMMARY", nameof(ProgressSummary.ProgressId));
        MapTable<UserStreak>(modelBuilder, "USER_STREAK", nameof(UserStreak.StreakId));

        modelBuilder.Entity<UserDietPreference>(e =>
        {
            e.ToTable("USER_DIET_PREFERENCE");
            e.HasKey(x => new { x.ProfileId, x.DietStyleId });
            e.Property(x => x.ProfileId).HasColumnName("profile_id");
            e.Property(x => x.DietStyleId).HasColumnName("diet_style_id");
        });

        modelBuilder.Entity<UserAccount>(e =>
        {
            e.Property(x => x.Email).HasMaxLength(255).IsRequired();
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.PasswordHash).HasMaxLength(255).IsRequired();
            e.Property(x => x.AuthProvider).HasMaxLength(20).IsRequired();
            e.Property(x => x.TokenVersion).HasDefaultValue(1);
            e.HasOne(x => x.Profile).WithOne(x => x.User).HasForeignKey<UserProfile>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<UserProfile>(e =>
        {
            e.Property(x => x.FullName).HasMaxLength(120).IsRequired();
            e.Property(x => x.Sex).HasMaxLength(10).IsRequired();
            e.Property(x => x.ActivityLevel).HasMaxLength(20).IsRequired();
            e.Property(x => x.HeightCm).HasPrecision(5, 1);
            e.Property(x => x.Bmi).HasPrecision(5, 2);
            e.Property(x => x.AllergiesRestrictions);
            e.Property(x => x.ProfilePhoto).HasMaxLength(500);
            e.HasOne(x => x.Goal).WithMany().HasForeignKey(x => x.GoalId).OnDelete(DeleteBehavior.NoAction);
        });
        modelBuilder.Entity<UserDietPreference>(e =>
        {
            e.HasOne(x => x.Profile).WithMany(x => x.DietPreferences).HasForeignKey(x => x.ProfileId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.DietStyle).WithMany().HasForeignKey(x => x.DietStyleId).OnDelete(DeleteBehavior.NoAction);
        });
        modelBuilder.Entity<NutritionTarget>(e =>
        {
            e.HasIndex(x => x.UserId).IsUnique();
        });
        modelBuilder.Entity<UserSettings>(e =>
        {
            e.HasIndex(x => x.UserId).IsUnique();
            e.Property(x => x.EnergyUnit).HasMaxLength(5); e.Property(x => x.WeightUnit).HasMaxLength(5);
            e.Property(x => x.HeightUnit).HasMaxLength(6); e.Property(x => x.AppearanceMode).HasMaxLength(10); e.Property(x => x.TextSize).HasMaxLength(10);
        });
        modelBuilder.Entity<Reminder>(e =>
        {
            e.Property(x => x.ReminderCategory).HasMaxLength(20); e.Property(x => x.ReminderName).HasMaxLength(40);
        });
        modelBuilder.Entity<Notification>(e =>
        {
            e.Property(x => x.NotificationType).HasMaxLength(20); e.Property(x => x.Title).HasMaxLength(150);
            e.Property(x => x.EventKey).HasMaxLength(120);
            e.HasIndex(x => new { x.UserId, x.EventKey }).IsUnique().HasFilter("[event_key] IS NOT NULL");
        });
        modelBuilder.Entity<EmailVerificationCode>(e =>
        {
            e.Property(x => x.VerificationCodeHash).HasMaxLength(100).IsRequired();
            e.HasIndex(x => new { x.UserId, x.CreatedAt });
        });
        modelBuilder.Entity<PasswordResetCode>(e =>
        {
            e.Property(x => x.VerificationCodeHash).HasMaxLength(100).IsRequired();
            e.Property(x => x.ResetTokenHash).HasMaxLength(64).IsFixedLength();
        });
        modelBuilder.Entity<Food>(e =>
        {
            e.Property(x => x.FoodName).HasMaxLength(120); e.Property(x => x.FoodCategory).HasMaxLength(40);
            e.Property(x => x.DataSource).HasMaxLength(30); e.Property(x => x.ExternalFoodId).HasMaxLength(100);
            e.Property(x => x.Barcode).HasMaxLength(30); e.Property(x => x.Brand).HasMaxLength(100);
            e.Property(x => x.Ingredients).HasMaxLength(2000);
            e.Property(x => x.CommonAllergens).HasMaxLength(500);
            e.Property(x => x.ServingWeightG).HasPrecision(7, 2); e.Property(x => x.CaloriesKcal).HasPrecision(8, 2);
            e.Property(x => x.ProteinG).HasPrecision(7, 2); e.Property(x => x.CarbsG).HasPrecision(7, 2); e.Property(x => x.FatG).HasPrecision(7, 2);
        });
        modelBuilder.Entity<MealScan>(e =>
        {
            e.Property(x => x.ImageSource).HasMaxLength(10); e.Property(x => x.ImageFile).HasMaxLength(500);
            e.Property(x => x.ScanStatus).HasMaxLength(20); e.Property(x => x.Provider).HasMaxLength(40); e.Property(x => x.ErrorMessage).HasMaxLength(500);
        });
        modelBuilder.Entity<MealLog>(e =>
        {
            e.Property(x => x.MealType).HasMaxLength(10);
            e.Property(x => x.Notes).HasMaxLength(200);
            e.Property(x => x.TotalKcal).HasPrecision(9, 2); e.Property(x => x.TotalProteinG).HasPrecision(8, 2);
            e.Property(x => x.TotalCarbsG).HasPrecision(8, 2); e.Property(x => x.TotalFatG).HasPrecision(8, 2);
            e.HasIndex(x => new { x.UserId, x.MealDate });
            e.HasIndex(x => x.ScanId).IsUnique().HasFilter("[scan_id] IS NOT NULL");
            e.HasOne<MealScan>().WithMany().HasForeignKey(x => x.ScanId).OnDelete(DeleteBehavior.NoAction);
        });
        modelBuilder.Entity<MealItem>(e =>
        {
            e.Property(x => x.Quantity).HasPrecision(6, 2); e.Property(x => x.PortionG).HasPrecision(8, 2);
            e.Property(x => x.FoodNameSnapshot).HasMaxLength(120); e.Property(x => x.ServingWeightGSnapshot).HasPrecision(8, 2);
            e.Property(x => x.CaloriesKcalSnapshot).HasPrecision(9, 2); e.Property(x => x.ProteinGSnapshot).HasPrecision(8, 2);
            e.Property(x => x.CarbsGSnapshot).HasPrecision(8, 2); e.Property(x => x.FatGSnapshot).HasPrecision(8, 2);
            e.HasOne(x => x.Meal).WithMany(x => x.Items).HasForeignKey(x => x.MealId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Food).WithMany().HasForeignKey(x => x.FoodId).OnDelete(DeleteBehavior.NoAction);
        });
        modelBuilder.Entity<ScanDetectedFood>(e =>
        {
            e.Property(x => x.EstimatedWeightG).HasPrecision(8, 2); e.Property(x => x.Quantity).HasPrecision(6, 2);
            e.HasOne<MealScan>().WithMany().HasForeignKey(x => x.ScanId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<Food>().WithMany().HasForeignKey(x => x.FoodId).OnDelete(DeleteBehavior.NoAction);
        });
        modelBuilder.Entity<ExerciseLog>(e => {
            e.Property(x => x.Status).HasMaxLength(15);
            e.Property(x => x.IntensityLevel).HasMaxLength(20);
            e.Property(x => x.MetValue).HasPrecision(4, 1);
            e.Property(x => x.CustomActivityName).HasMaxLength(80);
            e.Property(x => x.Notes).HasMaxLength(200);
            e.HasIndex(x => new { x.UserId, x.LogDate });
        });
        modelBuilder.Entity<DailyLifestyleLog>(e =>
        {
            e.HasIndex(x => new { x.UserId, x.LogDate }).IsUnique();
            e.Property(x => x.SleepHours).HasPrecision(4, 1); e.Property(x => x.SleepGoalHours).HasPrecision(4, 1);
        });
        modelBuilder.Entity<WeightLog>(e => { e.Property(x => x.WeightKg).HasPrecision(6, 2); e.HasIndex(x => new { x.UserId, x.LogDate }); });
        modelBuilder.Entity<DailySummary>(e =>
        {
            e.HasIndex(x => new { x.UserId, x.SummaryDate }).IsUnique(); e.Property(x => x.TotalKcal).HasPrecision(9, 2);
            e.Property(x => x.TotalProteinG).HasPrecision(8, 2);
            e.Property(x => x.TotalCarbsG).HasPrecision(8, 2);
            e.Property(x => x.TotalFatG).HasPrecision(8, 2);
            e.Property(x => x.AdherenceStatus).HasMaxLength(20);
        });
        modelBuilder.Entity<ProgressSummary>(e =>
        {
            e.HasIndex(x => new { x.UserId, x.PeriodType, x.PeriodStart }).IsUnique(); e.Property(x => x.PeriodType).HasMaxLength(10);
            e.Property(x => x.AvgKcal).HasPrecision(9, 2);
            e.Property(x => x.AvgProteinPct).HasPrecision(6, 2); e.Property(x => x.AvgCarbsPct).HasPrecision(6, 2); e.Property(x => x.AvgFatPct).HasPrecision(6, 2);
        });
        modelBuilder.Entity<UserStreak>(e => e.HasIndex(x => x.UserId).IsUnique());

        // Explicit user ownership FKs keep every personal table scoped to USER_ACCOUNT.user_id.
        modelBuilder.Entity<NutritionTarget>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<UserSettings>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Reminder>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Notification>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PasswordResetCode>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<EmailVerificationCode>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Feedback>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<DataRequest>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<MealScan>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<MealLog>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ExerciseLog>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<DailyLifestyleLog>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<WeightLog>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<DailySummary>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ProgressSummary>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<UserStreak>().HasOne<UserAccount>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }

    private static void MapTable<TEntity>(ModelBuilder modelBuilder, string tableName, string keyName) where TEntity : class
    {
        var entity = modelBuilder.Entity<TEntity>();
        entity.ToTable(tableName);
        var keyProperty = typeof(TEntity).GetProperty(keyName) ?? throw new InvalidOperationException($"Missing key property {keyName} on {typeof(TEntity).Name}.");
        entity.HasKey(keyName);
        entity.Property(keyName).ValueGeneratedOnAdd();
        foreach (var property in typeof(TEntity).GetProperties())
        {
            var type = Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType;
            var isScalar = type.IsPrimitive || type.IsEnum || type == typeof(string) || type == typeof(decimal) ||
                type == typeof(DateTime) || type == typeof(DateOnly) || type == typeof(TimeOnly) || type == typeof(Guid);
            if (isScalar) entity.Property(property.Name).HasColumnName(ToSnakeCase(property.Name));
        }
    }

    private static string ToSnakeCase(string value)
    {
        var chars = new List<char>(value.Length + 8);
        for (var i = 0; i < value.Length; i++)
        {
            var c = value[i];
            if (char.IsUpper(c) && i > 0) chars.Add('_');
            chars.Add(char.ToLowerInvariant(c));
        }
        return new string(chars.ToArray());
    }
}
