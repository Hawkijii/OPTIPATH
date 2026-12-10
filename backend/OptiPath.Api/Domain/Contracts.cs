using System.Text.Json;

namespace OptiPath.Api.Domain;

public sealed record RegisterRequest(
    string? Email, string? Password, string? FullName, int Age, string? Sex,
    decimal HeightCm, decimal WeightKg, string? GoalType, string? ActivityLevel,
    string[]? DietPreferences, string? Allergies, bool AcceptedTerms,
    int? DailyCalorieTarget = null, int? ProteinTargetGrams = null,
    int? CarbohydrateTargetGrams = null, int? FatTargetGrams = null);
public sealed record LoginRequest(string? Email, string? Password);
public sealed record ForgotPasswordRequest(string? Email);
public sealed record EmailAddressRequest(string? Email);
public sealed record VerifyEmailCodeRequest(string? Email, string? Code);
public sealed record VerifyResetCodeRequest(string? Email, string? Code);
public sealed record ResetPasswordRequest(string? ResetToken, string? NewPassword);
public sealed record ProfileUpdateRequest(string? FirstName, string? LastName, string? FullName, int? Age, string? Sex,
    decimal? HeightCm, decimal? WeightKg, string? ActivityLevel, string? GoalType, string[]? DietPreferences, string? Allergies);
public sealed record NutritionTargetRequest(int DailyCalorieTarget, int ProteinTargetGrams, int CarbohydrateTargetGrams, int FatTargetGrams);
public sealed record MealItemRequest(int? FoodId, string? Name, string? Provider, string? ProviderFoodId, string? Barcode,
    decimal ServingGrams, decimal Servings, decimal Calories, decimal Protein, decimal Carbs, decimal Fat, string? Serving, string? Source);
public sealed record CreateMealRequest(string? Date, string? Meal, int? ScanId, MealItemRequest[]? Items, string? TimeZone = null);
public sealed record UpdateMealItemRequest(string? Name, string? Meal, string? Serving, decimal? Servings, decimal? ServingGrams,
    int? FoodId, string? Provider, string? ProviderFoodId, decimal Calories, decimal Protein, decimal Carbs, decimal Fat);
public sealed record ActivityRequest(string? Type, int DurationMinutes, int? EstimatedCalories, int? Steps, string? Date, string? Notes, string? TimeZone = null, string? Intensity = null, string? CustomActivityName = null);
public sealed record UpdateActivityRequest(string? Type, int DurationMinutes, string? Intensity, string? CustomActivityName, string? Notes);
public sealed record WellnessRequest(string? Date, int? Steps, int? WaterMl, int? SleepMinutes, int? MovementBreaks, string? TimeZone = null);
public sealed record PreferencesRequest(
    Dictionary<string, bool>? Reminders, Dictionary<string, string>? Units,
    Dictionary<string, JsonElement>? Appearance, Dictionary<string, bool>? Privacy,
    NutritionTargetRequest? Targets = null);
public sealed record FeedbackRequest(string? Topic, string? Message);
public sealed record DeleteAccountRequest(string? CurrentPassword, string? ConfirmationText);
