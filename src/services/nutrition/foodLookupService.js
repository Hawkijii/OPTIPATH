import { api } from '../api/optipathApi';

/** The API returns nutrition per one serving, normally 100 g for provider data. */
export function normalizeFood(food = {}) {
  const provider = food.provider ?? food.source ?? food.dataSource ?? 'Nutrition database';
  const providerFoodId = String(food.providerFoodId ?? food.externalFoodId ?? food.fdcId ?? food.code ?? food.barcode ?? food.id ?? '');
  return {
    id: String(food.id ?? `${provider}:${providerFoodId}`),
    foodId: food.foodId ?? food.nutritionFoodId ?? null,
    provider,
    providerFoodId,
    barcode: food.barcode ?? food.code ?? null,
    name: food.name ?? food.description ?? food.foodName ?? food.productName ?? 'Unknown food',
    serving: food.serving ?? food.servingDescription ?? '100 g',
    servingGrams: Number(food.servingGrams ?? 100),
    calories: Number(food.calories ?? food.energyKcal ?? food.caloriesKcal ?? 0),
    protein: Number(food.protein ?? food.proteinGrams ?? 0),
    carbs: Number(food.carbs ?? food.carbohydrateGrams ?? food.carbohydratesGrams ?? 0),
    fat: Number(food.fat ?? food.fatGrams ?? 0),
    category: food.category ?? food.brand ?? 'Food database',
    source: food.nutritionSource ?? food.source ?? provider,
    dataQuality: food.dataQuality ?? food.completeness ?? null,
  };
}

export async function searchNutritionFoods(query, { signal } = {}) {
  const term = String(query ?? '').trim();
  if (term.length < 2) return [];
  const result = await api.nutrition.searchFoods(term, { signal });
  const items = Array.isArray(result) ? result : (result?.items ?? result?.foods ?? result?.data ?? []);
  return items.map(normalizeFood).filter((food) => food.name && (food.calories > 0 || food.protein > 0 || food.carbs > 0 || food.fat > 0));
}

export async function lookupPackagedFoodBarcode(barcode, { signal } = {}) {
  const value = String(barcode ?? '').trim();
  if (!value) throw new Error('Enter or scan a product barcode.');
  const result = await api.nutrition.lookupBarcode(value, { signal });
  const food = normalizeFood(result?.food ?? result?.product ?? result);
  if (!food.name || ![food.calories, food.protein, food.carbs, food.fat].some((v) => v > 0)) {
    throw new Error('This product does not have enough nutrition information. Enter the values from its food label instead.');
  }
  return food;
}
