import { Home, ScanLine, TrendingUp, UserRound, Info } from 'lucide-react';
import { BookIcon } from '../ui/BookIcon';
import { BottomNav, StatusBar, Logo } from '../ui/index.jsx';

function DesktopNavigation({ activeTab, onNavigate }) {
  const items = [
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'diary', label: 'Food Diary', Icon: BookIcon },
    { id: 'scan', label: 'Scan Meal', Icon: ScanLine },
    { id: 'progress', label: 'Progress', Icon: TrendingUp },
    { id: 'profile', label: 'Profile', Icon: UserRound },
  ];

  return (
    <aside className="desktop-nav" aria-label="Main navigation">
      <div className="desktop-brand"><Logo compact /></div>
      <nav className="desktop-nav-items">
        {items.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={activeTab === id ? 'active' : ''} aria-current={activeTab === id ? 'page' : undefined} onClick={() => onNavigate(id)}>
            <Icon size={19} strokeWidth={1.9} />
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

export function AppLayout({ children, noBottom, showDesktopNav, theme, contrast, textSize, activeTab, onNavigate, isScanning, toast, sessionWarning, onDismissSessionWarning }) {
  return (
    <div className={`app-viewport ${noBottom ? 'no-bottom' : ''} ${theme === 'Dark' ? 'dark-mode' : ''} ${contrast ? 'high-contrast' : ''}`} data-text={textSize.toLowerCase()}>
      {showDesktopNav && <DesktopNavigation activeTab={activeTab} onNavigate={onNavigate} />}
      <div className="app-main-column">
        <StatusBar />
        {sessionWarning && (
          <div className="session-warning" role="alert" aria-live="assertive">
            <span>Your session expires in about 5 minutes. Save your work; you may need to sign in again.</span>
            <button type="button" onClick={onDismissSessionWarning} aria-label="Dismiss session warning">Dismiss</button>
          </div>
        )}
        <main className={`screen-content ${isScanning ? 'scanning-content' : ''}`}>{children}</main>
        {!noBottom && <BottomNav active={activeTab} onChange={onNavigate} />}
        {!noBottom && <div className="home-indicator" />}
      </div>
      {toast && <div className="toast-message" role="status" aria-live="polite"><Info size={15} />{toast}</div>}
    </div>
  );
}
