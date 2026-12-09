import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_MOVEMENT_GOALS, summarizeDailyMovement, summarizeExerciseSessions } from './exerciseSummary.js';

test('exercise summary counts only workout sessions and preserves unavailable estimates', () => {
  const summary = summarizeExerciseSessions([
    { durationMinutes: 30, estimatedCalories: 180 },
    { durationMinutes: 20, estimatedCalories: null },
    { durationMinutes: 15, estimatedCalories: 90 },
  ]);

  assert.deepEqual(summary, {
    sessionCount: 3,
    totalMinutes: 65,
    estimatedCalories: 270,
    estimatedSessionCount: 2,
    unestimatedSessionCount: 1,
  });
});

test('empty or malformed exercise values do not invent exercise calories', () => {
  assert.deepEqual(summarizeExerciseSessions([{ durationMinutes: 20, estimatedCalories: null }]), {
    sessionCount: 1,
    totalMinutes: 20,
    estimatedCalories: 0,
    estimatedSessionCount: 0,
    unestimatedSessionCount: 1,
  });
  assert.equal(summarizeExerciseSessions(null).sessionCount, 0);
});

test('daily movement uses the separate 8,000-step and 6-break goals', () => {
  assert.deepEqual(DAILY_MOVEMENT_GOALS, { steps: 8000, movementBreaks: 6 });
  assert.deepEqual(summarizeDailyMovement({ steps: 4000, movementBreaks: 3 }), {
    steps: 4000,
    movementBreaks: 3,
    stepGoal: 8000,
    movementBreakGoal: 6,
    stepsPercent: 50,
    movementBreaksPercent: 50,
  });
});

test('daily movement progress is capped and never negative', () => {
  assert.deepEqual(summarizeDailyMovement({ steps: 12000, movementBreaks: -1 }), {
    steps: 12000,
    movementBreaks: 0,
    stepGoal: 8000,
    movementBreakGoal: 6,
    stepsPercent: 100,
    movementBreaksPercent: 0,
  });
});


test('daily movement respects goals returned by the API', () => {
  assert.deepEqual(summarizeDailyMovement({ steps: 3000, stepGoal: 6000, movementBreaks: 2, movementBreakGoal: 4 }), {
    steps: 3000, movementBreaks: 2, stepGoal: 6000, movementBreakGoal: 4, stepsPercent: 50, movementBreaksPercent: 50,
  });
});
