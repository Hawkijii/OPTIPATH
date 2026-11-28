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

export function scaleFoodServing(food, servings = 1, id = food.id) {
  const factor = Math.max(0, Number(servings) || 0);
  return {
    ...food,
    id,
    servings: factor,
    baseCalories: Number(food.baseCalories ?? food.calories ?? 0),
    baseProtein: Number(food.baseProtein ?? food.protein ?? 0),
    baseCarbs: Number(food.baseCarbs ?? food.carbs ?? 0),
    baseFat: Number(food.baseFat ?? food.fat ?? 0),
    calories: Math.round(Number(food.baseCalories ?? food.calories ?? 0) * factor),
    protein: Number((Number(food.baseProtein ?? food.protein ?? 0) * factor).toFixed(1)),
    carbs: Number((Number(food.baseCarbs ?? food.carbs ?? 0) * factor).toFixed(1)),
    fat: Number((Number(food.baseFat ?? food.fat ?? 0) * factor).toFixed(1)),
  };
}

export function getCalorieStatus(consumed, target) {
  const remaining = Number(target || 0) - Number(consumed || 0);
  return { remaining, overTarget: Number(target) > 0 && remaining < 0, percent: Number(target) > 0 ? Math.min(100, (consumed / target) * 100) : 0 };
}
