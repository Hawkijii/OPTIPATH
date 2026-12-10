import { number } from '../../utils/formatters';
import { energyToDisplay } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';

export function CalorieRing({ value, goal, size = 'normal' }) {
  const units = useUnits();
  const percent = Math.min(100, (value / Math.max(1, goal)) * 100);
  return <div className={`calorie-ring ${size} ${goal > 0 && value > goal ? 'over' : ''}`} style={{ '--pct': `${percent}%` }}><div className="calorie-ring-inner"><strong>{number(energyToDisplay(value, units.energy))}</strong><span>{units.energy === 'kJ' ? 'kJ' : 'kcal'} consumed</span></div></div>;
}
