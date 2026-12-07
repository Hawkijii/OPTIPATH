import { api } from '../api/optipathApi.js';

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

export function normalizeFood(food = {}) {
  const provider = food.provider ?? food.source ?? food.dataSource ?? 'Nutrition database';
  const providerFoodId = String(
    food.providerFoodId ?? food.externalFoodId ?? food.fdcId ?? food.code ?? food.barcode ?? food.id ?? '',
  );
  return {
    id:            String(food.id ?? `${provider}:${providerFoodId}`),
    foodId:        food.foodId ?? food.nutritionFoodId ?? null,
    provider,
    providerFoodId,
    barcode:       food.barcode ?? food.code ?? null,
    name:          food.name ?? food.description ?? food.foodName ?? food.productName ?? 'Unknown food',
    serving:       food.serving ?? food.servingDescription ?? '100 g',
    servingGrams:  Number(food.servingGrams ?? 100),
    calories:      Number(food.calories ?? food.energyKcal ?? food.caloriesKcal ?? 0),
    protein:       Number(food.protein ?? food.proteinGrams ?? 0),
    carbs:         Number(food.carbs ?? food.carbohydrateGrams ?? food.carbohydratesGrams ?? 0),
    fat:           Number(food.fat ?? food.fatGrams ?? 0),
    category:      food.category ?? food.brand ?? 'Food database',
    source:        food.nutritionSource ?? food.source ?? provider,
    dataQuality:   food.dataQuality ?? food.completeness ?? null,
    ingredients:   food.ingredients ?? null,
    // Confirmed allergen list from PhilFCT rows — comma-separated labels matching allergies.js
    commonAllergens: food.commonAllergens ?? null,
  };
}

// ---------------------------------------------------------------------------
// Session-scoped result cache
// Keeps the 30 most-recently-used queries in memory for the browser session.
// Identical successful queries reuse the cached result without touching providers.
// ---------------------------------------------------------------------------

const CACHE_MAX   = 30;   // maximum distinct queries to keep
const CACHE_TTL   = 10 * 60 * 1000;  // 10 minutes in ms

/** @type {Map<string, { results: { items: object[], warning: string }, ts: number }>} */
const searchCache = new Map();

function cacheKey(term) {
  return term.toLowerCase().trim();
}

function cacheGet(term) {
  const key   = cacheKey(term);
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) { searchCache.delete(key); return null; }
  // Refresh LRU order
  searchCache.delete(key);
  searchCache.set(key, entry);
  return entry.results;
}

function cacheSet(term, results) {
  const key = cacheKey(term);
  // Evict oldest entry when full
  if (searchCache.size >= CACHE_MAX) {
    searchCache.delete(searchCache.keys().next().value);
  }
  searchCache.set(key, { results, ts: Date.now() });
}

// ---------------------------------------------------------------------------
// Local database search
// ---------------------------------------------------------------------------

async function searchLocalFoods(query, { signal } = {}) {
  const term = String(query ?? '').trim();
  if (term.length < 2) return [];
  const result = await api.nutrition.searchFoods(term, { signal });
  const items  = Array.isArray(result) ? result : (result?.items ?? result?.foods ?? result?.data ?? []);
  return items
    .map(normalizeFood)
    .filter((f) => f.name && (f.calories > 0 || f.protein > 0 || f.carbs > 0 || f.fat > 0));
}

// ---------------------------------------------------------------------------
// RapidAPI search — only called when needed (local results are thin)
// ---------------------------------------------------------------------------

// Minimum number of local DB results before RapidAPI is skipped entirely.
// If the local DB already returns 3 or more matches we don't need RapidAPI.
const RAPID_SKIP_THRESHOLD = 3;

async function searchRapidFoods(query, { signal } = {}) {
  const term = String(query ?? '').trim();
  if (term.length < 2) return [];
  const result = await api.nutrition.searchRapidFoods(term, 8, { signal });
  const items  = Array.isArray(result) ? result : (result?.items ?? result?.foods ?? result?.data ?? []);
  return items
    .map(normalizeFood)
    .filter((f) => f.name && (f.calories > 0 || f.protein > 0 || f.carbs > 0 || f.fat > 0));
}

// ---------------------------------------------------------------------------
// Combined search — used by ManualEntryScreen
// ---------------------------------------------------------------------------

/**
 * Returns up to 10 food results and a warning when a provider fails.
 *
 * Strategy:
 *   1. Return cached results immediately if the same term was searched recently.
 *   2. Query the local OptiPath DB first (no external call, no rate-limit risk).
 *   3. Only call RapidAPI when the local DB returns fewer than RAPID_SKIP_THRESHOLD
 *      results — this keeps RapidAPI calls to a minimum.
 *   4. Merge and de-duplicate by normalised food name; local results appear first.
 *   5. Cache complete searches for 10 minutes so provider failures can be retried.
 */
export async function searchNutritionFoods(query, { signal } = {}) {
  const term = String(query ?? '').trim();
  if (term.length < 2) return [];

  // 1. Cache hit — no network calls at all
  const cached = cacheGet(term);
  if (cached) return cached;

  // 2. Local DB search (fast, no rate limit)
  let local = [];
  let localError = null;
  try { local = await searchLocalFoods(term, { signal }); }
  catch (err) {
    if (err?.name === 'AbortError') throw err;
    localError = err;
  }

  // 3. Only call RapidAPI when local results are sparse
  let rapid = [];
  let rapidError = null;
  if (local.length < RAPID_SKIP_THRESHOLD) {
    try { rapid = await searchRapidFoods(term, { signal }); }
    catch (err) {
      if (err?.name === 'AbortError') throw err;
      rapidError = err;
    }
  }

  // 4. Merge — local first, then de-duplicated RapidAPI results
  const canon       = (name) => String(name ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  const localNames  = new Set(local.map((f) => canon(f.name)));
  const uniqueRapid = rapid.filter((f) => !localNames.has(canon(f.name)));
  const merged      = [...local, ...uniqueRapid].slice(0, 10);
  if (!merged.length && (localError || rapidError)) {
    const unavailable = [
      localError && 'the local food catalogue',
      rapidError && 'external food search',
    ].filter(Boolean).join(' and ');
    throw new Error(`Food search could not reach ${unavailable}. Try again or enter the food manually.`);
  }

  const warning = localError
    ? 'The local food catalogue is unavailable; showing external search results.'
    : rapidError
      ? 'External food search is unavailable; showing local catalogue results.'
      : '';
  const result = { items: merged, warning };

  // Do not cache partial results: a retry should be able to recover from a provider outage.
  if (!localError && !rapidError) cacheSet(term, result);
  return result;
}

// ---------------------------------------------------------------------------
// Barcode lookup (unchanged)
// ---------------------------------------------------------------------------

export async function lookupPackagedFoodBarcode(barcode, { signal } = {}) {
  const value = String(barcode ?? '').trim();
  if (!value) throw new Error('Enter or scan a product barcode.');
  const result = await api.nutrition.lookupBarcode(value, { signal });
  const food   = normalizeFood(result?.food ?? result?.product ?? result);
  if (!food.name || ![food.calories, food.protein, food.carbs, food.fat].some((v) => v > 0)) {
    throw new Error(
      'This product does not have enough nutrition information. Enter the values from its food label instead.',
    );
  }
  return food;
}
