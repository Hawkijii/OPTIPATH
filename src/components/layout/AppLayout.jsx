import { CheckCircle2 } from 'lucide-react';
import { BottomNav, StatusBar } from '../ui/index.jsx';

export function AppLayout({ children, noBottom, theme, contrast, textSize, activeTab, onNavigate, isScanning, toast }) {
  return (
    <div className={`app-viewport ${noBottom ? 'no-bottom' : ''} ${theme === 'Dark' ? 'dark-mode' : ''} ${contrast ? 'high-contrast' : ''}`} data-text={textSize.toLowerCase()}>
      <StatusBar />
      <main className={`screen-content ${isScanning ? 'scanning-content' : ''}`}>{children}</main>
      {!noBottom && <BottomNav active={activeTab} onChange={onNavigate} />}
      {!noBottom && <div className="home-indicator" />}
      {toast && <div className="toast-message" role="status" aria-live="polite"><CheckCircle2 size={15} />{toast}</div>}
    </div>
  );
}
