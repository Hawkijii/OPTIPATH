import { useEffect, useMemo, useState } from 'react';
import { number } from '../../utils/formatters';

const RANGES = [
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
  { label: '3 Months', value: '3months' },
];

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

export function ProgressScreen({ goals, progressData, onLoadProgress }) {
  const [range, setRange] = useState('week');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.resolve(onLoadProgress?.(range))
      .catch((err) => { if (active) setError(err?.message || 'Progress data could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range, onLoadProgress]);

  const weightTrend = progressData?.weightTrend ?? [];
  const adherence = progressData?.calorieAdherence ?? [];
  const macros = progressData?.averageMacros ?? null;
  const validWeightRows = weightTrend.filter((row) => Number(row.weightKg ?? row.weight ?? 0) > 0);
  const latestWeight = validWeightRows.length ? Number(validWeightRows.at(-1).weightKg ?? validWeightRows.at(-1).weight) : null;
  const chartPoints = useMemo(() => linePoints(weightTrend), [weightTrend]);
  const rangeLabel = RANGES.find((item) => item.value === range)?.label ?? 'Week';
  const macroPercent = (actual, target) => target > 0 ? Math.min(100, Math.round((Number(actual || 0) / Number(target)) * 100)) : 0;

  return <div className="main-screen progress-screen">
    <div className="screen-title centered-title">Progress</div>
    <div className="range-tabs">{RANGES.map((item) => <button key={item.value} className={range === item.value ? 'active' : ''} onClick={() => setRange(item.value)}>{item.label}</button>)}</div>
    {error && <p className="food-search-message" role="alert">{error}</p>}
    {loading && <p className="muted-small" role="status">Loading your progress…</p>}

    <section className="progress-card weight-progress-card">
      <div className="card-section-title"><b>Weight Trend</b><span>{rangeLabel}</span></div>
      {latestWeight != null ? <>
        <div className="weight-legend"><span>Current: {number(latestWeight)} kg</span><small>Latest recorded weight</small></div>
        {chartPoints ? <svg className="line-chart" viewBox="0 0 330 112" role="img" aria-label="Weight trend based on your saved measurements"><path d="M0 92H330" stroke="#e8ece8"/><path d="M0 16H330M0 54H330" stroke="#eff2ef" strokeDasharray="3 4"/><polyline points={chartPoints} fill="none" stroke="#33965d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg> : <p className="empty-meal">Add another weight measurement to see a trend.</p>}
        <div className="chart-labels">{weightTrend.slice(-7).map((point, index) => <span key={`${point.date}-${index}`}>{point.label ?? (point.date ? new Date(`${point.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }) : '—')}</span>)}</div>
      </> : <p className="empty-meal">No weight history has been recorded for this period.</p>}
    </section>

    <section className="progress-card adherence-progress-card">
      <div className="card-section-title"><b>Calorie Adherence</b><span>Daily goal: {goals.calories ? `${number(goals.calories)} kcal` : 'Not set'}</span></div>
      <p className="muted-small">Your saved food intake compared with your daily target.</p>
      {adherence.length ? <div className="adherence-bars">{adherence.map((row, index) => {
        const consumed = Number(row.consumedCalories ?? row.calories ?? 0);
        const target = Number(row.targetCalories ?? goals.calories ?? 0);
        const pct = target > 0 ? Math.min(120, (consumed / target) * 100) : 0;
        return <div key={`${row.date}-${index}`} title={`${number(consumed)} / ${number(target)} kcal`}><i className={target > 0 && consumed > target ? 'over' : ''} style={{ height: `${Math.max(3, pct / 1.2)}%` }}/><small>{row.label ?? (row.date ? new Date(`${row.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1) : '—')}</small></div>;
      })}</div> : <p className="empty-meal">No meal history is available for this period yet.</p>}
      <div className="chart-legend"><span><i className="green-dot"/> On target</span><span><i className="red-dot"/> Above target</span></div>
    </section>

    <section className="progress-card macro-progress-card">
      <div className="card-section-title"><b>Average Macros</b><span>{rangeLabel}</span></div>
      <p className="muted-small">Average daily intake from your saved diary.</p>
      {macros ? <div className="macro-donuts"><div><i className="donut protein"><b>{macroPercent(macros.proteinGrams, goals.protein)}%</b></i><small>Protein</small></div><div><i className="donut carbs"><b>{macroPercent(macros.carbohydrateGrams ?? macros.carbsGrams, goals.carbs)}%</b></i><small>Carbs</small></div><div><i className="donut fats"><b>{macroPercent(macros.fatGrams, goals.fat)}%</b></i><small>Fat</small></div></div> : <p className="empty-meal">Macro averages will appear after meals are recorded.</p>}
    </section>
    {Number(progressData?.streakDays) > 0 && <div className="streak-card"><span>🔥</span><div><b>{progressData.streakDays}-Day Streak</b><small>Based on days with saved diary entries.</small></div></div>}
  </div>;
}
