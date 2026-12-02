import test from 'node:test';
import assert from 'node:assert/strict';
import { sumNutrition, scaleFoodServing, getCalorieStatus, calculateNutritionTargets } from '../src/features/nutrition/mealCalculations.js';

test('sumNutrition totals each macro for diary entries', () => {
  const result = sumNutrition([
    { calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3 },
    { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  ]);
  assert.deepEqual(result, { calories: 295, protein: 33.7, carbs: 28.2, fat: 3.9 });
});

test('scaleFoodServing keeps a base value and multiplies selected servings', () => {
  const result = scaleFoodServing({ id: 'rice', calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3 }, 1.5);
  assert.equal(result.servings, 1.5);
  assert.equal(result.calories, 195);
  assert.equal(result.protein, 4.1);
  assert.equal(result.carbs, 42.3);
  assert.equal(result.fat, 0.5);
});

test('getCalorieStatus reports remaining calories and over-target status', () => {
  assert.deepEqual(getCalorieStatus(2200, 2000), { remaining: -200, overTarget: true, percent: 100 });
});

test('nutrition target calculator returns an estimate for supported adult profile values', () => {
  const result = calculateNutritionTargets({ age: 22, sex: 'Female', heightCm: 165, weightKg: 60, activityLevel: 'Moderate', goalType: 'Maintain' });
  assert.equal(result.isEstimate, true);
  assert.equal(result.method, 'Mifflin-St Jeor estimate');
  assert.ok(result.calories > 0);
});

test('nutrition target calculator does not return adult estimates for minors or unspecified sex', () => {
  assert.equal(calculateNutritionTargets({ age: 17, sex: 'Female', heightCm: 165, weightKg: 60 }), null);
  assert.equal(calculateNutritionTargets({ age: 22, sex: 'Other', heightCm: 165, weightKg: 60 }), null);
});
