import { initials } from '../../utils/formatters';

export function Avatar({ name, large = false }) { return <span className={`avatar ${large ? 'large' : ''}`}>{initials(name || 'OptiPath Member')}</span>; }
