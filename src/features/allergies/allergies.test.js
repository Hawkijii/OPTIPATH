import test from 'node:test';
import assert from 'node:assert/strict';
import { findPossibleAllergens, hasSavedAllergies, parseAllergies, serializeAllergies } from './allergies.js';

test('serialize and parse round-trip into the existing allergies string', () => {
  const text = serializeAllergies({ selected: ['peanuts', 'shellfish'], other: 'kiwi', otherSelected: true });
  assert.equal(text, 'Peanuts, Shellfish, Other: kiwi');
  assert.deepEqual(parseAllergies(text), { selected: ['peanuts', 'shellfish'], other: 'kiwi', otherSelected: true });
});

test('legacy free text is preserved as Other and empty means no allergies', () => {
  assert.deepEqual(parseAllergies('kiwi, Milk'), { selected: ['milk'], other: 'kiwi', otherSelected: true });
  assert.equal(serializeAllergies({}), '');
  assert.equal(hasSavedAllergies('None reported'), false);
});

test('possible allergens match food names only and never claim safety', () => {
  assert.deepEqual(findPossibleAllergens('Garlic shrimp pasta', 'Shellfish, Wheat / Gluten'), ['Shellfish', 'Wheat / Gluten']);
  assert.deepEqual(findPossibleAllergens('Coconut water', 'Peanuts, Tree nuts'), []);
  assert.deepEqual(findPossibleAllergens('Grilled chicken', ''), []);
});
