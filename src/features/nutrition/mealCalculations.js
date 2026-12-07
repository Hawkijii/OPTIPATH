/** Pure nutrition calculations shared by dashboard, diary, and meal-entry screens. */
export const emptyNutrition = () => ({ calories: 0, protein: 0, carbs: 0, fat: 0 });

export function sumNutrition(items = []) {
  return items.reduce((total, item) => ({
    calories: total.calories + Number(item.calories || 0),
    protein: total.protein + Number(item.protein || 0),
    carbs: total.carbs + Number(item.carbs || 0),
    fat: total.fat + Number(item.fat || 0),
  }), emptyNutrition());
}

export function removeNutritionItem(items = [], id) {
  return items.filter((item) => item.id !== id);
}

export function scaleFoodServing(food, servings = 1, id = food.id) {
  const factor = Math.max(0, Number(servings) || 0);
  const roundToOneDecimal = (value) => Math.round((value + Number.EPSILON) * 10) / 10;
  return {
    ...food,
    id,
    servings: factor,
    baseCalories: Number(food.baseCalories ?? food.calories ?? 0),
    baseProtein: Number(food.baseProtein ?? food.protein ?? 0),
    baseCarbs: Number(food.baseCarbs ?? food.carbs ?? 0),
    baseFat: Number(food.baseFat ?? food.fat ?? 0),
    calories: Math.round(Number(food.baseCalories ?? food.calories ?? 0) * factor),
    protein: roundToOneDecimal(Number(food.baseProtein ?? food.protein ?? 0) * factor),
    carbs: roundToOneDecimal(Number(food.baseCarbs ?? food.carbs ?? 0) * factor),
    fat: roundToOneDecimal(Number(food.baseFat ?? food.fat ?? 0) * factor),
  };
}

export function getCalorieStatus(consumed, target) {
  const remaining = Number(target || 0) - Number(consumed || 0);
  return { remaining, overTarget: Number(target) > 0 && remaining < 0, percent: Number(target) > 0 ? Math.min(100, (consumed / target) * 100) : 0 };
}


/**
 * Non-clinical adult estimate based on Mifflin-St Jeor and a broad activity multiplier.
 * Deliberately returns null for minors, ages outside the commonly validated adult range,
 * or an unspecified sex coefficient; these users should set targets with qualified guidance.
 */
export function calculateNutritionTargets({ age, sex, heightCm, weightKg, activityLevel = 'Moderate', goalType = 'Maintain' }) {
  const a = Number(age);
  const h = Number(heightCm);
  const w = Number(weightKg);
  if (!Number.isFinite(a) || a < 18 || a > 78 || !Number.isFinite(h) || h <= 0 || !Number.isFinite(w) || w <= 0) return null;
  if (!['Male', 'Female'].includes(sex)) return null;
  const activity = { Sedentary: 1.2, Light: 1.375, Moderate: 1.55, 'Very active': 1.725 }[activityLevel] ?? 1.55;
  const bmr = (10 * w) + (6.25 * h) - (5 * a) + (sex === 'Male' ? 5 : -161);
  const maintenance = Math.round(bmr * activity);
  const multiplier = goalType === 'Weight Loss' ? 0.9 : goalType === 'Muscle Gain' ? 1.05 : 1;
  const calories = Math.max(0, Math.round(maintenance * multiplier / 10) * 10);
  const protein = Math.round((calories * 0.25) / 4);
  const carbs = Math.round((calories * 0.45) / 4);
  const fat = Math.round((calories * 0.30) / 9);
  return { calories, protein, carbs, fat, maintenanceCalories: maintenance, method: 'Mifflin-St Jeor estimate', isEstimate: true };
}
