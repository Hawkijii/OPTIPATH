import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXERCISE_CATALOGUE,
  getDefaultExerciseIntensity,
  getExerciseDefinition,
  isIntensityAvailable,
} from './exerciseCatalogue.js';

test('exercise catalogue has unique, non-empty activity names', () => {
  const names = EXERCISE_CATALOGUE.map((item) => item.name);
  assert.equal(names.length, new Set(names.map((name) => name.toLowerCase())).size);
  assert.ok(names.length >= 25);
  assert.ok(names.every((name) => name.trim().length > 0));
});

test('common exercise activities expose intensity choices', () => {
  for (const name of ['Walking', 'Running', 'Cycling', 'Swimming', 'Hiking', 'Badminton', 'Basketball', 'Pickleball', 'Volleyball', 'Tennis']) {
    const activity = getExerciseDefinition(name);
    assert.ok(activity, `${name} should be available`);
    assert.ok(activity.intensities.length > 0, `${name} should have at least one supported intensity`);
    assert.ok(activity.intensities.includes(activity.defaultIntensity), `${name} default intensity must be valid`);
  }
});

test('activities with a single published reference use Typical rather than invented intensity tiers', () => {
  for (const name of ['Pickleball', 'Zumba', 'Table tennis', 'Stair climber', 'Jump rope']) {
    assert.deepEqual(getExerciseDefinition(name).intensities, ['Typical']);
    assert.equal(getDefaultExerciseIntensity(name), 'Typical');
  }
});

test('Other remains loggable but has no estimated intensity reference', () => {
  assert.deepEqual(getExerciseDefinition('Other').intensities, []);
  assert.equal(isIntensityAvailable('Other', 'Moderate'), false);
});

test('intensity availability is activity-specific', () => {
  assert.equal(isIntensityAvailable('Walking', 'Light'), true);
  assert.equal(isIntensityAvailable('Elliptical trainer', 'Light'), false);
  assert.equal(isIntensityAvailable('Badminton', 'Light'), false);
  assert.equal(isIntensityAvailable('Walking', 'Extreme'), false);
});
