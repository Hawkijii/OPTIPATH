import { Home, ScanLine, TrendingUp, User } from 'lucide-react';
import { BookIcon } from './BookIcon';

export function BottomNav({ active, onChange }) {
  const items = [
    { id: 'home', label: 'Home', Icon: Home }, { id: 'diary', label: 'Diary', Icon: BookIcon },
    { id: 'scan', label: 'Scan', Icon: ScanLine }, { id: 'progress', label: 'Progress', Icon: TrendingUp },
    { id: 'profile', label: 'Profile', Icon: User },
  ];
  return <nav className="bottom-nav">{items.map(({ id, label, Icon }) => <button key={id} type="button" className={active === id ? 'active' : ''} aria-current={active === id ? 'page' : undefined} onClick={() => onChange(id)}><span><Icon size={18}/></span><small>{label}</small></button>)}</nav>;
}
