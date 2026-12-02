import { number } from '../../utils/formatters';

export function CalorieRing({ value, goal, size = 'normal' }) {
  const percent = Math.min(100, (value / Math.max(1, goal)) * 100);
  return <div className={`calorie-ring ${size} ${goal > 0 && value > goal ? 'over' : ''}`} style={{ '--pct': `${percent}%` }}><div className="calorie-ring-inner"><strong>{number(value)}</strong><span>kcal consumed</span></div></div>;
}
