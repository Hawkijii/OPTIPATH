export const DAILY_MOVEMENT_GOALS = Object.freeze({ steps: 8000, movementBreaks: 6 });

export function summarizeExerciseSessions(sessions = []) {
  const rows = Array.isArray(sessions) ? sessions : [];
  const estimated = rows.filter((row) => Number.isFinite(row?.estimatedCalories) && row.estimatedCalories > 0);

  return {
    sessionCount: rows.length,
    totalMinutes: rows.reduce((sum, row) => sum + Math.max(0, Number(row?.durationMinutes) || 0), 0),
    estimatedCalories: estimated.reduce((sum, row) => sum + row.estimatedCalories, 0),
    estimatedSessionCount: estimated.length,
    unestimatedSessionCount: rows.length - estimated.length,
  };
}

export function summarizeDailyMovement(wellness = {}) {
  const steps = Math.max(0, Number(wellness?.steps) || 0);
  const movementBreaks = Math.max(0, Number(wellness?.movementBreaks) || 0);
  const stepGoal = Math.max(1, Number(wellness?.stepGoal) || DAILY_MOVEMENT_GOALS.steps);
  const movementBreakGoal = Math.max(1, Number(wellness?.movementBreakGoal) || DAILY_MOVEMENT_GOALS.movementBreaks);

  return {
    steps,
    movementBreaks,
    stepGoal,
    movementBreakGoal,
    stepsPercent: Math.min(100, Math.round((steps / stepGoal) * 100)),
    movementBreaksPercent: Math.min(100, Math.round((movementBreaks / movementBreakGoal) * 100)),
  };
}
