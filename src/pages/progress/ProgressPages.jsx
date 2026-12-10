import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { number } from '../../utils/formatters';
import { formatEnergy, formatWeight } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';

const RANGES = [
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
  { label: '3 Months', value: '3months' },
];
const EMPTY_WEIGHT_TREND = [];

function linePoints(rows = []) {
  const validRows = rows.filter((row) => Number(row.weightKg ?? row.weight ?? 0) > 0);
  if (validRows.length < 2) return '';
  const values = validRows.map((row) => Number(row.weightKg ?? row.weight));
  const min = Math.min(...values) - 1;
  const max = Math.max(...values) + 1;
  return validRows.map((row, index) => {
    const value = Number(row.weightKg ?? row.weight ?? 0);
    const x = 5 + (index / Math.max(validRows.length - 1, 1)) * 320;
    const y = 95 - ((value - min) / Math.max(max - min, 1)) * 76;
    return `${x},${y}`;
  }).join(' ');
}

function ExerciseProgress({ data, rangeLabel, energyUnit }) {
  if (!data) return <section className="progress-card exercise-progress-card"><div className="card-section-title"><b>Exercise Progress</b><span>{rangeLabel}</span></div><p className="empty-meal">Exercise history for this period will appear here once it is available.</p></section>;
  const total = Number(data.totalMinutes ?? data.durationMinutes ?? 0);
  const sessions = Number(data.sessions ?? data.workoutSessions ?? 0);
  const goalMinutes = Number(data.goalMinutes ?? 0);
  const goalPct = goalMinutes > 0 ? Math.round((total / goalMinutes) * 100) : null;
  const daily = Array.isArray(data.daily) ? data.daily : [];
  const maxDaily = Math.max(1, ...daily.map((d) => Number(d.minutes || 0)));
  const breakdown = Array.isArray(data.breakdown) ? data.breakdown : [];
  const breakdownTotal = breakdown.reduce((sum, row) => sum + Number(row.minutes || 0), 0);
  const palette = ['green', 'blue', 'orange'];
  return <>
    <div className="exercise-progress-head"><h2>Exercise Progress</h2><small>{rangeLabel}</small></div>
    <section className="progress-card exercise-kpis"><div><small>Exercise duration</small><strong>{number(total)} min</strong></div><div><small>Workout sessions</small><strong>{number(sessions)}</strong></div><div><small>Estimated energy burned</small><strong>{Number(data.estimatedCalories) > 0 ? `~${formatEnergy(data.estimatedCalories, energyUnit)}` : '—'}</strong></div></section>
    {goalPct !== null && <section className="progress-card"><div className="card-section-title"><b>Weekly exercise goal</b><span>{goalPct}%</span></div><p className="muted-small">{number(total)} / {number(goalMinutes)} min</p><i className="goal-track"><u style={{ width: `${Math.min(100, goalPct)}%` }}/></i></section>}
    {daily.length > 0 && <section className="progress-card"><div className="card-section-title"><b>Workout Activity</b></div><p className="muted-small">Exercise duration · min</p><div className="workout-bars">{daily.map((d, i) => <div key={`${d.label}-${i}`}><small>{number(d.minutes || 0)}</small><i style={{ height: `${Math.max(3, (Number(d.minutes || 0) / maxDaily) * 100)}%` }}/><small>{d.label}</small></div>)}</div></section>}
    {breakdown.length > 0 && <section className="progress-card"><div className="card-section-title"><b>Exercise Type Breakdown</b></div><p className="muted-small">Duration by activity type</p><div className="type-breakdown">{breakdown.map((row, i) => { const pct = breakdownTotal > 0 ? Math.round((Number(row.minutes || 0) / breakdownTotal) * 100) : 0; return <div key={row.type}><div><span><i className={palette[i % 3]}/>{row.type}</span><small>{number(row.minutes || 0)} min · {pct}%</small></div><i className={`type-track ${palette[i % 3]}`}><u style={{ width: `${pct}%` }}/></i></div>; })}</div></section>}
  </>;
}

function WeightUpdateCard({ weight, units, onUpdate }) {
  return <section className="progress-card weight-update-card" aria-labelledby="weight-update-title"><div><b id="weight-update-title">Weight check-in (optional)</b>
    <p>{weight ? `Current weight on file: ${formatWeight(weight, units.weight)}.` : 'No weight on file yet.'} Weigh in whenever it suits you; there is no daily requirement.</p>
    <small>Updating your weight in your profile adds a point to the Weight Trend chart. A separate daily weight log is not available yet.</small></div>
    <button type="button" className="secondary-full" onClick={onUpdate}>Update weight</button></section>;
}

export function ProgressScreen({ goals, progressData, onLoadProgress, onBack, profile, onUpdateWeight }) {
  const units = useUnits();
  const [range, setRange] = useState('week');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => onLoadProgress?.(range))
      .catch((err) => { if (active) setError(err?.message || 'Progress data could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range, onLoadProgress]);
  function changeRange(value) {
    if (value === range) return;
    setLoading(true);
    setError('');
    setRange(value);
  }

  const weightTrend = progressData?.weightTrend ?? EMPTY_WEIGHT_TREND;
  const adherence = progressData?.calorieAdherence ?? [];
  const macros = progressData?.averageMacros ?? null;
  const validWeightRows = weightTrend.filter((row) => Number(row.weightKg ?? row.weight ?? 0) > 0);
  const latestWeight = validWeightRows.length ? Number(validWeightRows.at(-1).weightKg ?? validWeightRows.at(-1).weight) : null;
  const chartPoints = useMemo(() => linePoints(weightTrend), [weightTrend]);
  const rangeLabel = RANGES.find((item) => item.value === range)?.label ?? 'Week';
  const macroPercent = (actual, target) => target > 0 ? Math.min(100, Math.round((Number(actual || 0) / Number(target)) * 100)) : 0;

  return <div className="main-screen progress-screen">
    <header className="diary-head"><button type="button" className="back-button" onClick={onBack} aria-label="Go back"><ArrowLeft size={18}/></button><strong>Progress</strong><span/></header>
    <div className="range-tabs">{RANGES.map((item) => <button key={item.value} className={range === item.value ? 'active' : ''} onClick={() => changeRange(item.value)}>{item.label}</button>)}</div>
    {error && <p className="food-search-message" role="alert">{error}</p>}
    {loading && <p className="muted-small" role="status">Loading your progress…</p>}

    <section className="progress-card weight-progress-card">
      <div className="card-section-title"><b>Weight Trend</b><span>{rangeLabel}</span></div>
      {latestWeight != null ? <>
        <div className="weight-legend"><span>Current: {formatWeight(latestWeight, units.weight)}</span><small>Latest recorded weight</small></div>
        {chartPoints ? <svg className="line-chart" viewBox="0 0 330 112" role="img" aria-label="Weight trend based on your saved measurements"><path d="M0 92H330" stroke="#e8ece8"/><path d="M0 16H330M0 54H330" stroke="#eff2ef" strokeDasharray="3 4"/><polyline points={chartPoints} fill="none" stroke="#33965d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg> : <p className="empty-meal">Add another weight measurement to see a trend.</p>}
        <div className="chart-labels">{weightTrend.slice(-7).map((point, index) => <span key={`${point.date}-${index}`}>{point.label ?? (point.date ? new Date(`${point.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }) : '—')}</span>)}</div>
      </> : <p className="empty-meal">No weight history has been recorded for this period.</p>}
    </section>

    <section className="progress-card adherence-progress-card">
      <div className="card-section-title"><b>Energy Adherence</b><span>Daily goal: {goals.calories ? formatEnergy(goals.calories, units.energy) : 'Not set'}</span></div>
      <p className="muted-small">Your saved food intake compared with your daily target.</p>
      {adherence.length ? <div className="adherence-bars">{adherence.map((row, index) => {
        const consumed = Number(row.consumedCalories ?? row.calories ?? 0);
        const target = Number(row.targetCalories ?? goals.calories ?? 0);
        const pct = target > 0 ? Math.min(120, (consumed / target) * 100) : 0;
        return <div key={`${row.date}-${index}`} title={`${formatEnergy(consumed, units.energy)} / ${formatEnergy(target, units.energy)}`}><i className={target > 0 && consumed > target ? 'over' : ''} style={{ height: `${Math.max(3, pct / 1.2)}%` }}/><small>{row.label ?? (row.date ? new Date(`${row.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1) : '—')}</small></div>;
      })}</div> : <p className="empty-meal">No meal history is available for this period yet.</p>}
      <div className="chart-legend"><span><i className="green-dot"/> On target</span><span><i className="red-dot"/> Above target</span></div>
    </section>

    <section className="progress-card macro-progress-card">
      <div className="card-section-title"><b>Average Macros</b><span>{rangeLabel}</span></div>
      <p className="muted-small">Average daily intake from your saved diary.</p>
      {macros ? <div className="macro-donuts"><div><i className="donut protein"><b>{macroPercent(macros.proteinGrams, goals.protein)}%</b></i><small>Protein</small></div><div><i className="donut carbs"><b>{macroPercent(macros.carbohydrateGrams ?? macros.carbsGrams, goals.carbs)}%</b></i><small>Carbs</small></div><div><i className="donut fats"><b>{macroPercent(macros.fatGrams, goals.fat)}%</b></i><small>Fat</small></div></div> : <p className="empty-meal">Macro averages will appear after meals are recorded.</p>}
    </section>
    {onUpdateWeight && <WeightUpdateCard weight={profile?.weight} units={units} onUpdate={onUpdateWeight}/>}
    <ExerciseProgress data={progressData?.exerciseProgress} rangeLabel={rangeLabel} energyUnit={units.energy}/>
  </div>;
}
