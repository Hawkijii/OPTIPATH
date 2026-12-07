import { NavGlyph } from './NavGlyph.jsx';

const ITEMS = [
  { id: 'home', label: 'Home' }, { id: 'diary', label: 'Diary' }, { id: 'scan', label: 'Scan' },
  { id: 'progress', label: 'Progress' }, { id: 'profile', label: 'Profile' },
];

export function BottomNav({ active, onChange }) {
  return <nav className="bottom-nav" aria-label="Main navigation">{ITEMS.map(({ id, label }) => <button key={id} type="button" className={`${active === id ? 'active' : ''} ${id === 'scan' ? 'nav-scan' : ''}`} aria-current={active === id ? 'page' : undefined} onClick={() => onChange(id)}><span><NavGlyph id={id} active={active === id} /></span><small>{label}</small></button>)}</nav>;
}
