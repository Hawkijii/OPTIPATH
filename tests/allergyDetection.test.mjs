/**
 * Allergy detection tests — covers all 6 scenarios from the prompt.
 *
 * Uses the same findPossibleAllergens / hasSavedAllergies logic as the UI.
 * Run with: node --test tests/allergyDetection.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Load the allergies module directly (pure JS, no JSX)
const __dir = path.dirname(fileURLToPath(import.meta.url));
const src   = readFileSync(path.join(__dir, '../src/features/allergies/allergies.js'), 'utf8');

// Strip the ES module export keywords so we can eval the logic in this test
const code = src
  .replace(/^export\s+/gm, '')
  .replace(/^import\s.+$/gm, '');

// eslint-disable-next-line no-new-func
const mod = new Function(`${code}; return { findPossibleAllergens, hasSavedAllergies, parseAllergies, serializeAllergies, ALLERGY_OPTIONS };`)();
const { findPossibleAllergens, hasSavedAllergies } = mod;

// ---------------------------------------------------------------------------
// Scenario 1 — Peanut allergy + peanut butter (name + ingredients)
// ---------------------------------------------------------------------------
describe('Scenario 1: peanut allergy + peanut butter', () => {
  it('detects peanut from food name alone', () => {
    const hits = findPossibleAllergens('PEANUT BUTTER', 'Peanuts', null);
    assert.ok(hits.length > 0, 'Expected peanut hit from food name');
    assert.ok(hits.some(h => h.toLowerCase().includes('peanut')), `Hits: ${hits}`);
  });

  it('detects peanut from ingredient list (PEANUTS, SUGAR, PALM OIL, SALT)', () => {
    const hits = findPossibleAllergens('PEANUT BUTTER', 'Peanuts', 'PEANUTS, SUGAR (DRIED CANE SYRUP), PALM OIL, SALT.');
    assert.ok(hits.length > 0, 'Expected peanut hit from ingredients');
    assert.ok(hits.some(h => h.toLowerCase().includes('peanut')), `Hits: ${hits}`);
  });
});

// ---------------------------------------------------------------------------
// Scenario 2 — Milk allergy + cheese (name + USDA ingredient list)
// ---------------------------------------------------------------------------
describe('Scenario 2: milk allergy + cheese', () => {
  it('detects milk from food name "cheese"', () => {
    const hits = findPossibleAllergens('CHEESE', 'Milk / Dairy', null);
    assert.ok(hits.length > 0, 'Expected milk hit from food name "cheese"');
  });

  it('detects milk from ingredient list (CRAFTED FROM CULTURED MILK, ENZYMES, SALT)', () => {
    const hits = findPossibleAllergens('CHEESE', 'Milk / Dairy', 'CRAFTED FROM CULTURED MILK, ENZYMES, SALT.');
    assert.ok(hits.length > 0, 'Expected milk hit from ingredient list');
    assert.ok(hits.some(h => h.toLowerCase().includes('milk') || h.toLowerCase().includes('dairy')), `Hits: ${hits}`);
  });
});

// ---------------------------------------------------------------------------
// Scenario 3 — Shrimp allergy + shrimp food
// ---------------------------------------------------------------------------
describe('Scenario 3: shellfish allergy + shrimp', () => {
  it('detects shrimp from food name', () => {
    const hits = findPossibleAllergens('SHRIMP', 'Shellfish', null);
    assert.ok(hits.length > 0, 'Expected shellfish hit from food name "SHRIMP"');
  });

  it('detects shrimp from ingredient list (SHRIMP, SALT)', () => {
    const hits = findPossibleAllergens('GRILLED SEAFOOD MEDLEY', 'Shellfish', 'SHRIMP, SALT.');
    assert.ok(hits.length > 0, 'Expected shellfish hit from ingredient "SHRIMP"');
  });
});

// ---------------------------------------------------------------------------
// Scenario 4 — No matching allergen
// ---------------------------------------------------------------------------
describe('Scenario 4: no matching allergen', () => {
  it('returns no hits for plain chicken breast with no allergies listed', () => {
    const hits = findPossibleAllergens('CHICKEN BREAST', 'Peanuts, Shellfish', null);
    assert.strictEqual(hits.length, 0, 'Expected no hits for chicken breast');
  });

  it('returns no hits when ingredient list has no allergen keywords', () => {
    const hits = findPossibleAllergens('GRILLED CHICKEN', 'Peanuts, Milk / Dairy',
      'CHICKEN BREAST, WATER, SALT, VINEGAR, SODIUM PHOSPHATES.');
    assert.strictEqual(hits.length, 0, 'Expected no hits — no allergen in ingredients');
  });
});

// ---------------------------------------------------------------------------
// Scenario 5 — Incomplete ingredient information
// ---------------------------------------------------------------------------
describe('Scenario 5: incomplete / missing ingredient info', () => {
  it('falls back to name-only matching when ingredients is null', () => {
    // "peanut sauce" contains "peanut" in its name
    const hits = findPossibleAllergens('PEANUT SAUCE', 'Peanuts', null);
    assert.ok(hits.length > 0, 'Name-based fallback should still detect peanut');
  });

  it('returns no hits and does not throw when ingredients is an empty string', () => {
    assert.doesNotThrow(() => {
      const hits = findPossibleAllergens('MYSTERY SNACK', 'Peanuts, Milk / Dairy', '');
      assert.strictEqual(hits.length, 0, 'Empty ingredient string should produce no hits');
    });
  });

  it('hasSavedAllergies is true when allergies are set', () => {
    assert.ok(hasSavedAllergies('Peanuts, Shellfish'));
  });

  it('hasSavedAllergies is false when empty', () => {
    assert.ok(!hasSavedAllergies(''));
    assert.ok(!hasSavedAllergies('none'));
  });
});

// ---------------------------------------------------------------------------
// Scenario 6 — Multiple registered allergies, multiple hits
// ---------------------------------------------------------------------------
describe('Scenario 6: multiple allergies, multiple hits', () => {
  it('flags both peanut and milk when present', () => {
    const hits = findPossibleAllergens(
      'PEANUT BUTTER COOKIE',
      'Peanuts, Milk / Dairy',
      'PEANUTS, SUGAR, BUTTER, MILK CHOCOLATE, FLOUR.',
    );
    assert.ok(hits.length >= 2, `Expected at least 2 allergen hits, got ${hits.length}: ${hits}`);
    assert.ok(hits.some(h => h.toLowerCase().includes('peanut')), 'Peanut not flagged');
    assert.ok(hits.some(h => h.toLowerCase().includes('milk') || h.toLowerCase().includes('dairy')), 'Milk not flagged');
  });

  it('flags wheat and egg together', () => {
    const hits = findPossibleAllergens(
      'PASTA',
      'Wheat / Gluten, Eggs',
      'WHEAT FLOUR, EGG WHITES, WATER, SALT.',
    );
    assert.ok(hits.length >= 2, `Expected ≥2 hits, got ${hits.length}: ${hits}`);
    assert.ok(hits.some(h => h.toLowerCase().includes('wheat') || h.toLowerCase().includes('gluten')), 'Wheat not flagged');
    assert.ok(hits.some(h => h.toLowerCase().includes('egg')), 'Egg not flagged');
  });
});
