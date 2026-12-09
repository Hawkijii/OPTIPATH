/**
 * UI catalogue only: activity names and the effort levels supported by the
 * backend's reference table. MET values stay server-side so the browser cannot
 * submit or override calorie calculations.
 */
export const EXERCISE_CATALOGUE = Object.freeze([
  { name: 'Walking', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Running', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Cycling', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Swimming', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Hiking', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Jump rope', category: 'Cardio & endurance', defaultIntensity: 'Typical', intensities: ['Typical'] },
  { name: 'Elliptical trainer', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Moderate', 'Vigorous'] },
  { name: 'Rowing machine', category: 'Cardio & endurance', defaultIntensity: 'Moderate', intensities: ['Moderate', 'Vigorous'] },
  { name: 'Stair climber', category: 'Cardio & endurance', defaultIntensity: 'Typical', intensities: ['Typical'] },

  { name: 'Strength training', category: 'Strength & conditioning', defaultIntensity: 'Light', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Calisthenics', category: 'Strength & conditioning', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Circuit training', category: 'Strength & conditioning', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'HIIT', category: 'Strength & conditioning', defaultIntensity: 'Moderate', intensities: ['Moderate', 'Vigorous'] },
  { name: 'Aerobic dance', category: 'Strength & conditioning', defaultIntensity: 'Moderate', intensities: ['Moderate', 'Vigorous'] },
  { name: 'Yoga', category: 'Strength & conditioning', defaultIntensity: 'Light', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Pilates', category: 'Strength & conditioning', defaultIntensity: 'Light', intensities: ['Light', 'Moderate'] },
  { name: 'Zumba', category: 'Strength & conditioning', defaultIntensity: 'Typical', intensities: ['Typical'] },
  { name: 'Dancing', category: 'Strength & conditioning', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },

  { name: 'Badminton', category: 'Sports', defaultIntensity: 'Moderate', intensities: ['Moderate', 'Vigorous'] },
  { name: 'Basketball', category: 'Sports', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Pickleball', category: 'Sports', defaultIntensity: 'Typical', intensities: ['Typical'] },
  { name: 'Soccer', category: 'Sports', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Volleyball', category: 'Sports', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Tennis', category: 'Sports', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Table tennis', category: 'Sports', defaultIntensity: 'Typical', intensities: ['Typical'] },
  { name: 'Boxing', category: 'Sports', defaultIntensity: 'Moderate', intensities: ['Light', 'Moderate', 'Vigorous'] },
  { name: 'Other', category: 'Other', defaultIntensity: 'Not specified', intensities: [] },
]);

export function getExerciseDefinition(activityName) {
  const name = String(activityName ?? '').trim();
  return EXERCISE_CATALOGUE.find((item) => item.name.toLowerCase() === name.toLowerCase())
    ?? EXERCISE_CATALOGUE.find((item) => item.name === 'Other');
}

export function getDefaultExerciseIntensity(activityName) {
  return getExerciseDefinition(activityName)?.defaultIntensity ?? 'Not specified';
}

export function isIntensityAvailable(activityName, intensity) {
  return getExerciseDefinition(activityName)?.intensities.includes(intensity) ?? false;
}
