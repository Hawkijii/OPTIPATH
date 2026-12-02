import { ArrowLeft } from 'lucide-react';

export function BackHeader({ title, onBack, right }) {
  return <header className="sub-header"><button className="back-button" onClick={onBack} aria-label="Go back"><ArrowLeft size={18}/></button><strong>{title}</strong><div className="sub-header-right">{right}</div></header>;
}
