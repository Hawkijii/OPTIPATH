import { Home, TrendingUp, User } from 'lucide-react';
import diaryIcon from '../../assets/brand/diarybooknav.png';
import scanIcon from '../../assets/brand/scannernavcentericon.png';

const maskStyle = { WebkitMaskImage: `url(${diaryIcon})`, maskImage: `url(${diaryIcon})` };

/* Official OptiPath navigation artwork: the diary book and the centre scan mark.
   The scan mark is white artwork, so it always sits on the brand-green disc. */
export function NavGlyph({ id, active, size = 20 }) {
  if (id === 'diary') return active
    ? <span className="nav-diary-mask" style={{ ...maskStyle, width: size, height: size }} aria-hidden="true" />
    : <img className="nav-image" src={diaryIcon} width={size} height={size} alt="" aria-hidden="true" />;
  if (id === 'scan') return <span className="scan-orb" aria-hidden="true"><img src={scanIcon} width="20" height="20" alt="" /></span>;
  const Icon = { home: Home, progress: TrendingUp, profile: User }[id];
  return Icon ? <Icon size={size} aria-hidden="true" /> : null;
}
