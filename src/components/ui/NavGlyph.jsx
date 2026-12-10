import { Home, TrendingUp, User } from 'lucide-react';
import diaryIcon from '../../assets/brand/diarybooknav.png';
import scanIcon from '../../assets/brand/scannernavcentericon.png';

export function NavGlyph({ id, size = 20 }) {
  if (id === 'diary') return <img className="nav-image nav-diary-icon" src={diaryIcon} width={size} height={size} alt="" aria-hidden="true" />;
  if (id === 'scan') return <span className="scan-orb" aria-hidden="true"><img src={scanIcon} width="20" height="20" alt="" /></span>;
  const Icon = { home: Home, progress: TrendingUp, profile: User }[id];
  return Icon ? <Icon size={size} aria-hidden="true" /> : null;
}
