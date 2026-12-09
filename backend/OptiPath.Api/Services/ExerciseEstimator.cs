namespace OptiPath.Api.Services;

public sealed record ExerciseIntensityReference(
    string Level,
    decimal MetValue,
    string Description,
    string ReferenceCode);

public sealed record ExerciseActivityReference(
    string Name,
    string Category,
    string DefaultIntensity,
    string Guidance,
    IReadOnlyList<ExerciseIntensityReference> Intensities);

/// <summary>
/// Reference-based exercise energy estimates. MET references are population-level
/// approximations; they are not direct measurements of an individual user's calorie burn.
/// </summary>
public static class ExerciseEstimator
{
    private static ExerciseIntensityReference Ref(string level, decimal met, string description, string code) =>
        new(level, met, description, code);

    private static readonly IReadOnlyList<ExerciseActivityReference> ActivityList =
    [
        new("Walking", "Cardio & endurance", "Moderate", "Choose the pace closest to your session.",
        [
            Ref("Light", 2.8m, "Slow, level walking at about 2.0–2.4 mph", "2024 Adult Compendium 17152"),
            Ref("Moderate", 3.8m, "Level walking at about 2.8–3.4 mph", "2024 Adult Compendium 17190"),
            Ref("Vigorous", 4.8m, "Brisk exercise walking at about 3.5–3.9 mph", "2024 Adult Compendium 17200")
        ]),
        new("Running", "Cardio & endurance", "Moderate", "Select the pace that best matches your run.",
        [
            Ref("Light", 3.3m, "Very slow jog, about 2.6–3.7 mph", "2024 Adult Compendium 12026"),
            Ref("Moderate", 7.5m, "General jogging at a self-selected pace", "2024 Adult Compendium 12020"),
            Ref("Vigorous", 9.3m, "Running about 6.0–6.3 mph", "2024 Adult Compendium 12050")
        ]),
        new("Cycling", "Cardio & endurance", "Moderate", "Based on self-selected cycling effort.",
        [
            Ref("Light", 4.3m, "Easy self-selected cycling pace", "2024 Adult Compendium 01015"),
            Ref("Moderate", 7.0m, "Moderate self-selected cycling pace", "2024 Adult Compendium 01016"),
            Ref("Vigorous", 9.0m, "Vigorous self-selected cycling pace", "2024 Adult Compendium 01017")
        ]),
        new("Swimming", "Cardio & endurance", "Moderate", "Swimming references vary by stroke and pace.",
        [
            Ref("Light", 4.8m, "Recreational backstroke", "2024 Adult Compendium 18255"),
            Ref("Moderate", 5.8m, "Slow recreational freestyle laps", "2024 Adult Compendium 18240"),
            Ref("Vigorous", 9.8m, "Fast freestyle laps, vigorous effort", "2024 Adult Compendium 18230")
        ]),
        new("Hiking", "Cardio & endurance", "Moderate", "References represent different hiking conditions; carrying a pack raises effort.",
        [
            Ref("Light", 3.8m, "Slow hiking or ambling without a load", "2024 Adult Compendium 17081"),
            Ref("Moderate", 6.0m, "Cross-country hiking", "2024 Adult Compendium 17080"),
            Ref("Vigorous", 7.8m, "Hiking with a day pack", "2024 Adult Compendium 17012")
        ]),
        new("Jump rope", "Cardio & endurance", "Typical", "The 2024 reference provides a general rope-skipping value; no intensity tiers are inferred.",
        [Ref("Typical", 11.0m, "Rope skipping exercise, general", "2024 Adult Compendium 02068")]),
        new("Elliptical trainer", "Cardio & endurance", "Moderate", "The published reference includes moderate and vigorous effort only.",
        [
            Ref("Moderate", 5.0m, "Moderate effort", "2024 Adult Compendium 02048"),
            Ref("Vigorous", 9.0m, "Vigorous effort", "2024 Adult Compendium 02049")
        ]),
        new("Rowing machine", "Cardio & endurance", "Moderate", "Based on stationary rowing effort; power output affects energy use.",
        [
            Ref("Moderate", 5.0m, "Stationary rowing below 100 watts", "2024 Adult Compendium 02071"),
            Ref("Vigorous", 7.3m, "Stationary rowing, general vigorous effort", "2024 Adult Compendium 02070")
        ]),
        new("Stair climber", "Cardio & endurance", "Typical", "A single general stair-treadmill reference is available.",
        [Ref("Typical", 9.3m, "Stair treadmill ergometer, general", "2024 Adult Compendium 02065")]),

        new("Strength training", "Strength & conditioning", "Light", "Reference values vary by resistance routine and pace.",
        [
            Ref("Light", 3.5m, "Multiple resistance exercises, 8–15 reps at varied resistance", "2024 Adult Compendium 02054"),
            Ref("Moderate", 5.0m, "Resistance training such as squats or deadlifts", "2024 Adult Compendium 02052"),
            Ref("Vigorous", 6.0m, "Power lifting or bodybuilding, vigorous effort", "2024 Adult Compendium 02050")
        ]),
        new("Calisthenics", "Strength & conditioning", "Moderate", "Based on body-weight exercise effort.",
        [
            Ref("Light", 2.8m, "Light floor-based calisthenics", "2024 Adult Compendium 02024"),
            Ref("Moderate", 3.8m, "Moderate push-ups, sit-ups, pull-ups or lunges", "2024 Adult Compendium 02022"),
            Ref("Vigorous", 7.5m, "Vigorous calisthenics, including burpees and jumping jacks", "2024 Adult Compendium 02020")
        ]),
        new("Circuit training", "Strength & conditioning", "Moderate", "Based on circuit-training effort and rest periods.",
        [
            Ref("Light", 3.5m, "Light circuit training", "2024 Adult Compendium 02034"),
            Ref("Moderate", 5.0m, "Moderate circuit training", "2024 Adult Compendium 02035"),
            Ref("Vigorous", 7.5m, "Vigorous circuit training with minimal rest", "2024 Adult Compendium 02040")
        ]),
        new("HIIT", "Strength & conditioning", "Moderate", "HIIT estimates vary substantially by work intervals and recovery.",
        [
            Ref("Moderate", 7.0m, "High-intensity interval exercise, moderate effort", "2024 Adult Compendium 02210"),
            Ref("Vigorous", 11.0m, "Vigorous intervals such as burpees, mountain climbers and Tabata", "2024 Adult Compendium 02214")
        ]),
        new("Aerobic dance", "Strength & conditioning", "Moderate", "Based on low-impact aerobic dance or high-impact aerobic dance.",
        [
            Ref("Moderate", 4.8m, "Low-impact aerobic dance, moderate effort", "2024 Adult Compendium 02005"),
            Ref("Vigorous", 8.0m, "High-impact aerobic dance, vigorous effort", "2024 Adult Compendium 02006")
        ]),
        new("Yoga", "Strength & conditioning", "Light", "Yoga style changes the energy demand; choose the closest style.",
        [
            Ref("Light", 2.3m, "Hatha yoga", "2024 Adult Compendium 02150"),
            Ref("Moderate", 4.0m, "Power yoga", "2024 Adult Compendium 02160"),
            Ref("Vigorous", 8.0m, "High-intensity Hatha yoga", "2024 Adult Compendium 02153")
        ]),
        new("Pilates", "Strength & conditioning", "Light", "The published general Pilates references are light to moderate.",
        [
            Ref("Light", 1.8m, "Traditional mat Pilates", "2024 Adult Compendium 02103"),
            Ref("Moderate", 2.8m, "General Pilates", "2024 Adult Compendium 02105")
        ]),
        new("Zumba", "Strength & conditioning", "Typical", "A group-class reference is available; intensity-specific variants are not used here.",
        [Ref("Typical", 6.5m, "Zumba group class", "2024 Adult Compendium 02310")]),
        new("Dancing", "Strength & conditioning", "Moderate", "Dance styles vary widely; choose the closest broad reference.",
        [
            Ref("Light", 3.0m, "Slow ballroom dancing", "2024 Adult Compendium 03040"),
            Ref("Moderate", 4.5m, "Ethnic or cultural dancing", "2024 Adult Compendium 03025"),
            Ref("Vigorous", 9.8m, "Vigorous nightclub or folk dancing", "2024 Adult Compendium 03031")
        ]),

        new("Badminton", "Sports", "Moderate", "The available references cover social and competitive play.",
        [
            Ref("Moderate", 5.5m, "Social singles or doubles, general", "2024 Adult Compendium 15030"),
            Ref("Vigorous", 9.0m, "Competitive match play", "2024 Adult Compendium 15025")
        ]),
        new("Basketball", "Sports", "Moderate", "Select shooting practice, non-game play or a game.",
        [
            Ref("Light", 5.0m, "Shooting baskets", "2024 Adult Compendium 15070"),
            Ref("Moderate", 6.0m, "Non-game basketball, general", "2024 Adult Compendium 15050"),
            Ref("Vigorous", 8.0m, "Basketball game", "2024 Adult Compendium 15080")
        ]),
        new("Pickleball", "Sports", "Typical", "One recreational doubles average is available; do not extrapolate light or vigorous values.",
        [Ref("Typical", 5.6m, "Recreational doubles, average from a small college-student study", "Fountaine et al., 2026; n=23")]),
        new("Soccer", "Sports", "Moderate", "Includes walking, casual and competitive soccer references.",
        [
            Ref("Light", 3.5m, "Walking football or soccer", "2024 Adult Compendium 15615"),
            Ref("Moderate", 7.0m, "Casual soccer, general", "2024 Adult Compendium 15610"),
            Ref("Vigorous", 9.5m, "Competitive soccer", "2024 Adult Compendium 15605")
        ]),
        new("Volleyball", "Sports", "Moderate", "Based on recreational team play through competitive gym play.",
        [
            Ref("Light", 3.0m, "Non-competitive team volleyball", "2024 Adult Compendium 15720"),
            Ref("Moderate", 4.0m, "General volleyball", "2024 Adult Compendium 15710"),
            Ref("Vigorous", 6.0m, "Competitive indoor volleyball", "2024 Adult Compendium 15711")
        ]),
        new("Tennis", "Sports", "Moderate", "Doubles, general and competitive singles have different references.",
        [
            Ref("Light", 4.5m, "Tennis doubles", "2024 Adult Compendium 15685"),
            Ref("Moderate", 6.8m, "Tennis, general, moderate effort", "2024 Adult Compendium 15675"),
            Ref("Vigorous", 8.0m, "Competitive tennis or singles", "2024 Adult Compendium 15676 / 15690")
        ]),
        new("Table tennis", "Sports", "Typical", "A general table-tennis reference is available.",
        [Ref("Typical", 4.0m, "Table tennis, general", "2024 Adult Compendium 15660")]),
        new("Boxing", "Sports", "Moderate", "Punching-bag pace is used as the reference.",
        [
            Ref("Light", 5.8m, "Punching bag, general", "2024 Adult Compendium 15110"),
            Ref("Moderate", 7.0m, "Punching bag, about 60 beats per minute", "2024 Adult Compendium 15113"),
            Ref("Vigorous", 8.5m, "Punching bag, about 120 beats per minute", "2024 Adult Compendium 15115")
        ]),
    ];

    private static readonly IReadOnlyDictionary<string, ExerciseActivityReference> ByName =
        ActivityList.ToDictionary(x => x.Name, StringComparer.OrdinalIgnoreCase);

    private static readonly IReadOnlyDictionary<string, string> Aliases =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Jogging"] = "Running",
            ["Bike"] = "Cycling",
            ["Bicycling"] = "Cycling",
            ["Weights"] = "Strength training",
            ["Weight training"] = "Strength training",
            ["Resistance training"] = "Strength training",
            ["Rower"] = "Rowing machine",
            ["Rowing"] = "Rowing machine",
            ["Stairmaster"] = "Stair climber",
            ["Skipping"] = "Jump rope",
            ["Ping pong"] = "Table tennis",
            ["Football"] = "Soccer",
            ["Aerobics"] = "Aerobic dance",
            ["Other activity"] = "Other"
        };

    public static IReadOnlyList<ExerciseActivityReference> Catalogue => ActivityList;

    public static string CanonicalActivityName(string? activityName)
    {
        var normalized = (activityName ?? string.Empty).Trim();
        if (normalized.Length == 0) return "Walking";
        if (ByName.TryGetValue(normalized, out var exact)) return exact.Name;
        if (Aliases.TryGetValue(normalized, out var alias) && ByName.TryGetValue(alias, out var aliased)) return aliased.Name;
        return "Other";
    }

    public static string DefaultIntensity(string? activityName)
    {
        var canonical = CanonicalActivityName(activityName);
        return ByName.TryGetValue(canonical, out var activity) ? activity.DefaultIntensity : "Not specified";
    }

    public static bool TryResolveReference(
        string? activityName,
        string? requestedIntensity,
        out string canonicalName,
        out string? normalizedIntensity,
        out ExerciseIntensityReference? reference)
    {
        canonicalName = CanonicalActivityName(activityName);
        normalizedIntensity = null;
        reference = null;

        if (canonicalName == "Other") return true;
        if (!ByName.TryGetValue(canonicalName, out var activity)) return false;

        var chosenIntensity = string.IsNullOrWhiteSpace(requestedIntensity)
            ? activity.DefaultIntensity
            : requestedIntensity.Trim();
        reference = activity.Intensities.FirstOrDefault(x =>
            string.Equals(x.Level, chosenIntensity, StringComparison.OrdinalIgnoreCase));
        if (reference is null) return false;

        normalizedIntensity = reference.Level;
        return true;
    }

    public static int? EstimateCalories(ExerciseIntensityReference? reference, decimal? weightKg, int durationMinutes)
    {
        if (reference is null || weightKg is null || weightKg <= 0 || durationMinutes <= 0) return null;

        // Standard MET approximation: kcal = MET x 3.5 x kg x minutes / 200.
        var estimate = (double)reference.MetValue * 3.5d * (double)weightKg.Value * durationMinutes / 200d;
        if (!double.IsFinite(estimate) || estimate <= 0) return null;
        return (int)Math.Clamp(Math.Round(estimate, MidpointRounding.AwayFromZero), 1d, 10000d);
    }

    public static bool IsSupported(string? activityName) =>
        ByName.TryGetValue(CanonicalActivityName(activityName), out var activity) && activity.Intensities.Count > 0;
}
