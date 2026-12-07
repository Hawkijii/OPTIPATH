import logoUrl from '../../assets/brand/optipath-logo.png';

export function Logo({ compact = false }) {
  return <div className={`logo-lockup ${compact ? 'compact' : ''}`}>
    <img className="logo-mark logo-image" src={logoUrl} width="70" height="70" alt="" />
    <span className="logo-word">OPTIPATH</span>
    {!compact && <span className="logo-subtitle">AI powered nutrition, tailored to you</span>}
  </div>;
}
