namespace OptiPath.Api.Domain;

public sealed class UserAccount
{
    public int UserId { get; set; }
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string AuthProvider { get; set; } = "Email";
    public bool TermsAccepted { get; set; }
    public bool EmailVerified { get; set; }
    public bool IsActive { get; set; } = true;
    public int TokenVersion { get; set; } = 1;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public UserProfile? Profile { get; set; }
}

public sealed class Goal { public int GoalId { get; set; } public string GoalName { get; set; } = ""; public string? GoalDescription { get; set; } }
public sealed class DietStyle { public int DietStyleId { get; set; } public string DietName { get; set; } = ""; }
public sealed class ExerciseType { public int ExerciseTypeId { get; set; } public string TypeName { get; set; } = ""; }

public sealed class UserProfile
{
    public int ProfileId { get; set; }
    public int UserId { get; set; }
    public int GoalId { get; set; }
    public string FullName { get; set; } = "";
    public int Age { get; set; }
    public string Sex { get; set; } = "Other";
    public decimal HeightCm { get; set; }
    public string ActivityLevel { get; set; } = "Moderate";
    public decimal? Bmi { get; set; }
    public int? TdeeKcal { get; set; }
    public string? AllergiesRestrictions { get; set; }
    public string? ProfilePhoto { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public UserAccount? User { get; set; }
    public Goal? Goal { get; set; }
    public ICollection<UserDietPreference> DietPreferences { get; set; } = new List<UserDietPreference>();
}

public sealed class UserDietPreference { public int ProfileId { get; set; } public int DietStyleId { get; set; } public UserProfile? Profile { get; set; } public DietStyle? DietStyle { get; set; } }
public sealed class NutritionTarget { public int TargetId { get; set; } public int UserId { get; set; } public int DailyCalorieTargetKcal { get; set; } public int ProteinTargetG { get; set; } public int CarbsTargetG { get; set; } public int FatTargetG { get; set; } public DateTime UpdatedAt { get; set; } = DateTime.UtcNow; }

public sealed class UserSettings
{
    public int SettingsId { get; set; } public int UserId { get; set; }
    public string EnergyUnit { get; set; } = "kcal"; public string WeightUnit { get; set; } = "kg"; public string HeightUnit { get; set; } = "cm";
    public string AppearanceMode { get; set; } = "Light"; public string TextSize { get; set; } = "Default";
    public bool HigherContrast { get; set; } public bool ReducedMotion { get; set; }
    public bool ShowEmailOnProfile { get; set; } = true; public bool IncludeMetricsInExport { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class Reminder
{
    public int ReminderId { get; set; } public int UserId { get; set; }
    public string ReminderCategory { get; set; } = "Meal"; public string ReminderName { get; set; } = "";
    public TimeOnly? ReminderTime { get; set; } public int? IntervalMinutes { get; set; }
    public TimeOnly? WindowStart { get; set; } public TimeOnly? WindowEnd { get; set; } public bool IsEnabled { get; set; } = true;
}

public sealed class Notification
{
    public int NotificationId { get; set; } public int UserId { get; set; }
    public string NotificationType { get; set; } = "Alert"; public string Title { get; set; } = ""; public string Message { get; set; } = "";
    public DateTime SentAt { get; set; } = DateTime.UtcNow; public bool IsRead { get; set; } public DateTime? ReadAt { get; set; }
    public string? EventKey { get; set; }
}

public sealed class EmailVerificationCode
{
    public int EmailVerificationId { get; set; }
    public int UserId { get; set; }
    public string VerificationCodeHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public bool IsUsed { get; set; }
    public byte Attempts { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class PasswordResetCode
{
    public int ResetId { get; set; } public int UserId { get; set; }
    public string VerificationCodeHash { get; set; } = ""; public string? ResetTokenHash { get; set; }
    public DateTime ExpiresAt { get; set; } public bool IsUsed { get; set; } public byte Attempts { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow; public DateTime? VerifiedAt { get; set; }
}

public sealed class Feedback { public int FeedbackId { get; set; } public int UserId { get; set; } public string Topic { get; set; } = ""; public string Message { get; set; } = ""; public DateTime SubmittedAt { get; set; } = DateTime.UtcNow; }
public sealed class DataRequest { public int RequestId { get; set; } public int UserId { get; set; } public string RequestType { get; set; } = "Export"; public string? IncludedData { get; set; } public string RequestStatus { get; set; } = "Pending"; public DateTime RequestedAt { get; set; } = DateTime.UtcNow; }

public sealed class Food
{
    public int FoodId { get; set; } public string FoodName { get; set; } = ""; public string? FoodCategory { get; set; }
    public decimal ServingWeightG { get; set; } public decimal CaloriesKcal { get; set; } public decimal ProteinG { get; set; } public decimal CarbsG { get; set; } public decimal FatG { get; set; }
    public string DataSource { get; set; } = "Manual"; public string? ExternalFoodId { get; set; } public string? Barcode { get; set; } public string? Brand { get; set; }
    /// <summary>Raw ingredient list string (e.g. from USDA or PhilFCT). Used for ingredient-level allergy matching.</summary>
    public string? Ingredients { get; set; }
    /// <summary>Comma-separated confirmed allergens for this food (e.g. "Eggs, Milk / Dairy"). Populated for PhilFCT rows.</summary>
    public string? CommonAllergens { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow; public DateTime? UpdatedAt { get; set; }
}

public sealed class MealScan
{
    public int ScanId { get; set; } public int UserId { get; set; } public string ImageSource { get; set; } = "Upload";
    public string? ImageFile { get; set; } public string ScanStatus { get; set; } = "Processing"; public DateTime ScannedAt { get; set; } = DateTime.UtcNow;
    public string? Provider { get; set; } public string? ErrorMessage { get; set; }
}

public sealed class MealLog
{
    public int MealId { get; set; } public int UserId { get; set; } public int? ScanId { get; set; }
    public DateOnly MealDate { get; set; } public string MealType { get; set; } = "Lunch";
    public decimal TotalKcal { get; set; } public decimal TotalProteinG { get; set; } public decimal TotalCarbsG { get; set; } public decimal TotalFatG { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow; public DateTime? UpdatedAt { get; set; }
    public ICollection<MealItem> Items { get; set; } = new List<MealItem>();
}

public sealed class MealItem
{
    public int MealItemId { get; set; } public int MealId { get; set; } public int FoodId { get; set; }
    public decimal Quantity { get; set; } = 1; public decimal PortionG { get; set; }
    public string FoodNameSnapshot { get; set; } = ""; public decimal ServingWeightGSnapshot { get; set; }
    public decimal CaloriesKcalSnapshot { get; set; } public decimal ProteinGSnapshot { get; set; } public decimal CarbsGSnapshot { get; set; } public decimal FatGSnapshot { get; set; }
    public MealLog? Meal { get; set; } public Food? Food { get; set; }
}

public sealed class ScanDetectedFood { public int DetectedId { get; set; } public int ScanId { get; set; } public int FoodId { get; set; } public decimal EstimatedWeightG { get; set; } public decimal Quantity { get; set; } = 1; }
public sealed class ExerciseLog
{
    public int ExerciseId { get; set; }
    public int UserId { get; set; }
    public DateOnly LogDate { get; set; }
    public int ExerciseTypeId { get; set; }
    public int DurationMin { get; set; }
    public int? EstimatedKcal { get; set; }
    public string? IntensityLevel { get; set; }
    public decimal? MetValue { get; set; }
    public string? CustomActivityName { get; set; }
    public string Status { get; set; } = "Completed";
    public string? Notes { get; set; }
}

public sealed class DailyLifestyleLog
{
    public int LifestyleId { get; set; } public int UserId { get; set; } public DateOnly LogDate { get; set; }
    public int? Steps { get; set; } public int? StepGoal { get; set; } public int? ActiveTimeMin { get; set; }
    public int? MovementBreaksDone { get; set; } public int? MovementBreakGoal { get; set; }
    public int? HydrationGlasses { get; set; } public int? HydrationGoalGlasses { get; set; } public int? GlassSizeMl { get; set; }
    public decimal? SleepHours { get; set; } public decimal? SleepGoalHours { get; set; }
}

public sealed class WeightLog { public int WeightLogId { get; set; } public int UserId { get; set; } public DateOnly LogDate { get; set; } public decimal WeightKg { get; set; } }
public sealed class DailySummary { public int SummaryId { get; set; } public int UserId { get; set; } public DateOnly SummaryDate { get; set; } public decimal TotalKcal { get; set; } public decimal TotalProteinG { get; set; } public decimal TotalCarbsG { get; set; } public decimal TotalFatG { get; set; } public int? TargetKcalSnapshot { get; set; } public string? AdherenceStatus { get; set; } public bool IsOverTarget { get; set; } }
public sealed class ProgressSummary { public int ProgressId { get; set; } public int UserId { get; set; } public string PeriodType { get; set; } = "Week"; public DateOnly PeriodStart { get; set; } public DateOnly PeriodEnd { get; set; } public decimal? AvgKcal { get; set; } public decimal? AvgProteinPct { get; set; } public decimal? AvgCarbsPct { get; set; } public decimal? AvgFatPct { get; set; } }
public sealed class UserStreak { public int StreakId { get; set; } public int UserId { get; set; } public int CurrentStreakDays { get; set; } public int LongestStreakDays { get; set; } public DateOnly? LastStreakDate { get; set; } public DateTime UpdatedAt { get; set; } = DateTime.UtcNow; }
