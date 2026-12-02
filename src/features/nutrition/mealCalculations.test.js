import test from 'node:test';
import assert from 'node:assert/strict';
import { getCalorieStatus, scaleFoodServing, sumNutrition } from './mealCalculations.js';

test('sumNutrition totals calories and macros', () => {
  assert.deepEqual(sumNutrition([
    { calories: 100, protein: 4, carbs: 20, fat: 1 },
    { calories: 250, protein: 25, carbs: 10, fat: 8 },
  ]), { calories: 350, protein: 29, carbs: 30, fat: 9 });
});

test('scaleFoodServing recalculates the nutrition for the selected serving count', () => {
  const food = { id: 'rice', name: 'Rice', calories: 205, protein: 4.3, carbs: 45, fat: 0.4 };
  const doubled = scaleFoodServing(food, 2, 'rice-entry');
  assert.equal(doubled.id, 'rice-entry');
  assert.equal(doubled.calories, 410);
  assert.equal(doubled.carbs, 90);
});

test('getCalorieStatus distinguishes within-target and over-target days', () => {
  assert.deepEqual(getCalorieStatus(1500, 2000), { remaining: 500, overTarget: false, percent: 75 });
  assert.deepEqual(getCalorieStatus(2150, 2000), { remaining: -150, overTarget: true, percent: 100 });
});

test('getCalorieStatus does not call logged calories over target when no goal exists', () => {
  assert.deepEqual(getCalorieStatus(450, 0), { remaining: -450, overTarget: false, percent: 0 });
});
