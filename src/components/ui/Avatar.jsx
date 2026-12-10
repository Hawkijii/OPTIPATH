import { initials } from '../../utils/formatters';

export function Avatar({ name, large = false, photo }) {
  return <span className={`avatar ${large ? 'large' : ''}`}>{photo ? <img className="avatar-photo" src={photo} alt=""/> : initials(name || 'OptiPath Member')}</span>;
}
