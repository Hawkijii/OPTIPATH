import { number } from '../../utils/formatters';

export function MacroCard({ name, value, target, color }) {
  const amount = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  return <div className={`macro-card ${color}`}><div className="macro-title"><span>{name}</span><i/></div><strong>{number(value)}<small>g</small></strong><div className="macro-bar"><i style={{ width: `${amount}%` }}/></div><small className="macro-target">{number(target)}g</small></div>;
}
