export function Logo({ compact = false }) {
  return <div className={`logo-lockup ${compact ? 'compact' : ''}`}>
    <span className="logo-mark"><span>O</span><b>P</b></span>
    <span className="logo-word">OPTIPATH</span>
    {!compact && <span className="logo-subtitle">AI powered nutrition, tailored to you</span>}
  </div>;
}
