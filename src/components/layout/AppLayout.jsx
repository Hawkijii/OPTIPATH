import { useLayoutEffect, useRef } from 'react';
import { Info } from 'lucide-react';
import { BottomNav, Logo, NavGlyph } from '../ui/index.jsx';

function DesktopNavigation({ activeTab, onNavigate }) {
  const items = [
    { id: 'home', label: 'Home' },
    { id: 'diary', label: 'Food Diary' },
    { id: 'scan', label: 'Scan Meal' },
    { id: 'progress', label: 'Progress' },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <aside className="desktop-nav" aria-label="Main navigation">
      <div className="desktop-brand"><Logo compact /></div>
      <nav className="desktop-nav-items">
        {items.map(({ id, label }) => (
          <button key={id} type="button" className={activeTab === id ? 'active' : ''} aria-current={activeTab === id ? 'page' : undefined} onClick={() => onNavigate(id)}>
            <NavGlyph id={id} active={activeTab === id} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="desktop-nav-footer">
        <span>OPTIPATH</span>
        <small>Nutrition tracking</small>
      </div>
    </aside>
  );
}

export function AppLayout({ children, noBottom, showDesktopNav, theme, contrast, textSize, reducedMotion, activeTab, onNavigate, isScanning, toast, screen }) {
  const screenContentRef = useRef(null);

  useLayoutEffect(() => {
    if (screenContentRef.current) screenContentRef.current.scrollTop = 0;
  }, [screen]);

  return (
    <div className={`app-viewport ${noBottom ? 'no-bottom' : ''} ${theme === 'Dark' ? 'dark-mode' : ''} ${contrast ? 'high-contrast' : ''} ${reducedMotion ? 'reduce-motion' : ''}`} data-text={textSize.toLowerCase()}>
      {showDesktopNav && <DesktopNavigation activeTab={activeTab} onNavigate={onNavigate} />}
      <div className="app-main-column">
        <main ref={screenContentRef} className={`screen-content ${isScanning ? 'scanning-content' : ''}`}>{children}</main>
        {!noBottom && <BottomNav active={activeTab} onChange={onNavigate} />}
        {!noBottom && <div className="home-indicator" />}
      </div>
      {toast && <div className="toast-message" role="status" aria-live="polite"><Info size={15} />{toast}</div>}
    </div>
  );
}
