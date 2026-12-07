/**
 * Spot-checks the expanded Filipino dish keyword list.
 * Run with: node --test tests/filipinoDishKeywords.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const src   = readFileSync(path.join(__dir, '../src/features/allergies/allergies.js'), 'utf8');
const code  = src.replace(/^export\s+/gm, '').replace(/^import\s.+$/gm, '');
// eslint-disable-next-line no-new-func
const { findPossibleAllergens } = new Function(`${code}; return { findPossibleAllergens };`)();

const hit  = (dish, allergy) => findPossibleAllergens(dish, allergy, null).length > 0;
const miss = (dish, allergy) => findPossibleAllergens(dish, allergy, null).length === 0;

describe('Filipino dishes — scan name matching', () => {
  // Peanuts
  it('kare-kare → peanuts',         () => assert.ok(hit('Kare-kare', 'Peanuts')));
  it('kare kare → peanuts',         () => assert.ok(hit('Kare kare', 'Peanuts')));
  it('pinakbet  → peanuts',         () => assert.ok(hit('Pinakbet', 'Peanuts')));

  // Shellfish
  it('kare-kare with bagoong → shellfish', () => assert.ok(hit('Kare kare with bagoong', 'Shellfish')));
  it('sinigang na hipon → shellfish',      () => assert.ok(hit('Sinigang na hipon', 'Shellfish')));
  it('bagoong alamang → shellfish',        () => assert.ok(hit('Bagoong alamang', 'Shellfish')));
  it('adobong pusit → shellfish',          () => assert.ok(hit('Adobong pusit', 'Shellfish')));

  // Eggs
  it('tapsilog → eggs',         () => assert.ok(hit('Tapsilog', 'Eggs')));
  it('tortang talong → eggs',   () => assert.ok(hit('Tortang talong', 'Eggs')));
  it('arroz caldo → eggs',      () => assert.ok(hit('Arroz caldo', 'Eggs')));
  it('kwek kwek → eggs',        () => assert.ok(hit('Kwek kwek', 'Eggs')));
  it('leche flan → eggs',       () => assert.ok(hit('Leche flan', 'Eggs')));

  // Milk
  it('leche flan → milk',   () => assert.ok(hit('Leche flan', 'Milk / Dairy')));
  it('maja blanca → milk',  () => assert.ok(hit('Maja blanca', 'Milk / Dairy')));
  it('champorado → milk',   () => assert.ok(hit('Champorado', 'Milk / Dairy')));
  it('bibingka → milk',     () => assert.ok(hit('Bibingka', 'Milk / Dairy')));
  it('buko pandan → milk',  () => assert.ok(hit('Buko pandan', 'Milk / Dairy')));

  // Wheat
  it('pancit bihon → wheat',       () => assert.ok(hit('Pancit bihon', 'Wheat / Gluten')));
  it('lumpiang shanghai → wheat',  () => assert.ok(hit('Lumpiang shanghai', 'Wheat / Gluten')));
  it('pandesal → wheat',           () => assert.ok(hit('Pandesal', 'Wheat / Gluten')));
  it('ensaymada → wheat',          () => assert.ok(hit('Ensaymada', 'Wheat / Gluten')));

  // Soy
  it('chicken adobo → soy', () => assert.ok(hit('Chicken adobo', 'Soy')));
  it('tofu adobo → soy',    () => assert.ok(hit('Tofu adobo', 'Soy')));
  it('humba → soy',         () => assert.ok(hit('Humba', 'Soy')));

  // No false positives
  it('grilled chicken does NOT match peanuts', () => assert.ok(miss('Grilled chicken', 'Peanuts')));
  it('steamed rice does NOT match wheat',      () => assert.ok(miss('Steamed rice', 'Wheat / Gluten')));
  it('steamed rice does NOT match eggs',       () => assert.ok(miss('Steamed rice', 'Eggs')));
  it('grilled fish does NOT match shellfish',  () => assert.ok(miss('Grilled fish', 'Shellfish')));
});
