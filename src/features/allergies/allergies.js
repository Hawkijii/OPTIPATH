// Structured allergy options for the selectable UI. Selections are serialized into the existing
// free-text `allergies` field (profile.restrictions), so no new API field or endpoint is needed.
// `keywords` are matched against FOOD NAMES and AI-detected dish names (including Filipino dishes).
// They produce "possible allergen" notices — never a statement that a food is safe.
export const ALLERGY_OPTIONS = [
  {
    id: 'peanuts', label: 'Peanuts', aliases: ['peanut', 'peanuts'],
    keywords: [
      'peanut', 'groundnut',
      // Filipino dishes that commonly contain peanuts
      'kare-kare', 'kare kare', 'karekare', 'pinakbet', 'pad thai',
      'satay', 'peanut sauce', 'peanut butter',
    ],
  },
  {
    id: 'tree-nuts', label: 'Tree nuts', aliases: ['tree nut', 'tree nuts', 'nuts'],
    keywords: [
      'almond', 'walnut', 'cashew', 'pistachio', 'pecan', 'hazelnut',
      'macadamia', 'pine nut', 'mixed nuts', 'nutella',
      // Filipino dishes / contexts
      'buko pandan', 'leche flan', 'cassava cake', 'sans rival',
    ],
  },
  {
    id: 'milk', label: 'Milk / Dairy', aliases: ['milk', 'dairy', 'milk / dairy', 'lactose'],
    keywords: [
      'milk', 'cheese', 'cheddar', 'mozzarella', 'parmesan', 'yogurt', 'yoghurt',
      'butter', 'cream', 'whey', 'latte', 'custard', 'paneer', 'ice cream',
      // Filipino dishes that commonly contain milk or dairy
      'maja blanca', 'leche flan', 'buko pandan', 'graham', 'float',
      'cassava cake', 'bibingka', 'espasol', 'ginataan', 'pastillas',
      'champorado',   // often served with milk
      'hot chocolate', 'tsokolate',
    ],
  },
  {
    id: 'eggs', label: 'Eggs', aliases: ['egg', 'eggs'],
    keywords: [
      'egg', 'omelet', 'omelette', 'mayonnaise', 'mayo', 'meringue', 'quiche',
      // Filipino dishes that commonly contain eggs
      'tortang talong', 'torta', 'tokwa', 'arroz caldo', 'goto',
      'lugaw',          // sometimes contains egg
      'leche flan',     // egg-heavy custard
      'bibingka',       // may contain egg
      'ensaymada',      // egg-enriched bread
      'pandesal',       // may contain egg
      'shakoy',
      'kwek kwek', 'tokneneng',   // battered eggs
      'silog',          // most silog meals are served with egg
      'tapsilog', 'tocilog', 'longsilog', 'bangsilog', 'hotsilog',
      'spamsilog', 'cornsilog',
    ],
  },
  {
    id: 'fish', label: 'Fish', aliases: ['fish'],
    keywords: [
      'fish', 'salmon', 'tuna', 'cod', 'tilapia', 'sardine', 'anchovy', 'anchovies',
      'mackerel', 'trout', 'bangus', 'halibut', 'dilis', 'tuyo', 'daing', 'tinapa',
      'galunggong', 'espada', 'labahita', 'lapu-lapu', 'maya-maya',
      // Filipino fish-based dishes
      'sinigang na isda', 'paksiw na isda', 'kinilaw', 'nilaga',
      'fish ball', 'fishball', 'tempura', 'bacalao',
      // Fish sauce and paste — common in Filipino cooking
      'patis', 'bagoong isda',
    ],
  },
  {
    id: 'shellfish', label: 'Shellfish', aliases: ['shellfish', 'shrimp', 'crustacean'],
    keywords: [
      'shrimp', 'prawn', 'crab', 'lobster', 'clam', 'mussel', 'oyster',
      'scallop', 'squid', 'calamari', 'crayfish', 'alimasag', 'alimango',
      'sugpo', 'hipon', 'talaba', 'tahong', 'pusit',
      // Filipino shellfish dishes
      'sinigang na hipon', 'halabos', 'kare-kare',  // kare-kare often uses shrimp paste
      'ginataang hipon', 'adobong pusit',
      // Shrimp paste — extremely common in Filipino cooking
      'bagoong alamang', 'bagoong', 'alamang',
    ],
  },
  {
    id: 'soy', label: 'Soy', aliases: ['soy', 'soya'],
    keywords: [
      'soy', 'soya', 'tofu', 'edamame', 'miso', 'tempeh',
      // Soy sauce is in almost every Filipino adobo and many sauces
      'adobo',          // soy sauce base
      'humba',          // soy sauce base
      'tocino',         // often marinated with soy sauce
      'tapa',           // often marinated with soy sauce
      'teriyaki', 'oyster sauce',
      'tokwa',          // soy-based tofu
    ],
  },
  {
    id: 'wheat', label: 'Wheat / Gluten', aliases: ['wheat', 'gluten', 'wheat / gluten'],
    keywords: [
      'wheat', 'gluten', 'bread', 'pasta', 'spaghetti', 'macaroni', 'noodle',
      'flour', 'cracker', 'pizza', 'pancake', 'waffle', 'couscous', 'tortilla',
      'biscuit', 'cake', 'cereal', 'bun',
      // Filipino wheat-based foods
      'pandesal', 'ensaymada', 'mamon', 'putok', 'spanish bread',
      'pancit', 'miki', 'bihon',   // noodles
      'lumpia',                    // wrapper contains wheat
      'lumpiang shanghai', 'lumpiang sariwa',
      'embutido',                  // breadcrumb-bound
      'menudo',                    // may contain bread or flour
      'goto',                      // thickened with flour sometimes
      'halo-halo',                 // wafer / pinipig topping
      'shakoy',                    // fried dough
    ],
  },
  {
    id: 'sesame', label: 'Sesame', aliases: ['sesame'],
    keywords: [
      'sesame', 'tahini', 'hummus',
      'sesame oil', 'sesame seed',
      // Filipino/Asian dishes that often use sesame
      'sisig',    // sometimes finished with sesame oil
      'lumpia',   // dipping sauce may contain sesame
    ],
  },
];
export const OTHER_LABEL = 'Other';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsTerm = (text, term) => new RegExp(`(^|[^a-z])${escapeRegex(term)}(s|es)?([^a-z]|$)`, 'i').test(text);

/** Turns the stored allergies string into { selected: string[], other: string, otherSelected: boolean }. */
export function parseAllergies(value) {
  const selected = new Set();
  const others = [];
  let otherSelected = false;
  String(value || '').split(/[,;\n]+/).map((t) => t.trim()).filter(Boolean).forEach((token) => {
    const lower = token.toLowerCase();
    if (['none', 'none reported', 'no known allergies', 'n/a', 'na'].includes(lower)) return;
    if (lower === 'other') { otherSelected = true; return; }
    if (lower.startsWith('other:')) { otherSelected = true; const rest = token.slice(6).trim(); if (rest) others.push(rest); return; }
    const match = ALLERGY_OPTIONS.find((o) => o.label.toLowerCase() === lower || o.aliases.includes(lower));
    if (match) selected.add(match.id);
    else { otherSelected = true; others.push(token); }
  });
  return { selected: [...selected], other: others.join(', '), otherSelected };
}

/** Serializes selections into the existing free-text field, e.g. "Peanuts, Shellfish, Other: kiwi". */
export function serializeAllergies({ selected = [], other = '', otherSelected = false }) {
  const labels = ALLERGY_OPTIONS.filter((o) => selected.includes(o.id)).map((o) => o.label);
  const text = String(other || '').replace(/[;\n]+/g, ',').trim();
  if (otherSelected || text) labels.push(text ? `${OTHER_LABEL}: ${text}` : OTHER_LABEL);
  return labels.join(', ');
}

export function hasSavedAllergies(value) {
  const parsed = parseAllergies(value);
  return parsed.selected.length > 0 || parsed.otherSelected;
}

/**
 * Possible-allergen matches for one food against the saved allergies string.
 *
 * Priority order (highest confidence first):
 *   1. commonAllergens — the confirmed allergen list from a PhilFCT database row.
 *      If a PhilFCT row exists and its commonAllergens lists the allergen, the match
 *      is confirmed regardless of the food name.
 *   2. ingredients — the raw ingredient list string (USDA via RapidAPI or PhilFCT).
 *      Keyword-matched; more reliable than name-only.
 *   3. food name alone — keyword-matched; indicates a possible match.
 *
 * Returns the confirmed allergen label strings that match the user's saved allergies.
 */
export function findPossibleAllergens(foodName, allergiesValue, ingredients = null, commonAllergens = null) {
  const name = String(foodName || '').toLowerCase();
  if (!name) return [];
  const parsed = parseAllergies(allergiesValue);

  // 1. Check confirmed allergens from PhilFCT commonAllergens column.
  //    These are already in the same label format as ALLERGY_OPTIONS (e.g. "Eggs, Milk / Dairy").
  if (commonAllergens && String(commonAllergens).trim().length > 0) {
    const confirmedLabels = String(commonAllergens).split(',').map((t) => t.trim()).filter(Boolean);
    const hits = ALLERGY_OPTIONS
      .filter((o) => parsed.selected.includes(o.id) &&
        confirmedLabels.some((cl) => cl.toLowerCase() === o.label.toLowerCase()))
      .map((o) => o.label);
    // Also check "Other" custom allergies against the confirmed list
    parsed.other.split(',').map((t) => t.trim().toLowerCase()).filter((t) => t.length > 2)
      .forEach((term) => {
        if (confirmedLabels.some((cl) => cl.toLowerCase().includes(term))) hits.push(`Other: ${term}`);
      });
    if (hits.length > 0) return hits;
  }

  // 2 + 3. Fall back to ingredient list / food name keyword matching.
  const hasIngredients = ingredients && String(ingredients).trim().length > 0;
  const ingrText = hasIngredients ? String(ingredients).toLowerCase() : '';
  const matchText = (term) =>
    containsTerm(name, term) || (hasIngredients && containsTerm(ingrText, term));

  const hits = ALLERGY_OPTIONS
    .filter((o) => parsed.selected.includes(o.id) && o.keywords.some((k) => matchText(k)))
    .map((o) => o.label);

  parsed.other.split(',').map((t) => t.trim().toLowerCase()).filter((t) => t.length > 2)
    .forEach((term) => { if (matchText(term)) hits.push(`Other: ${term}`); });

  return hits;
}
