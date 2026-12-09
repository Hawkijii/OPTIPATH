import { Logo } from './Logo.jsx';

export function ConnectionLoader({ message = 'Connecting to OptiPath' }) {
  return (
    <main className="main-screen connection-loader" role="status" aria-live="polite" aria-busy="true">
      <div className="connection-loader-card">
        <Logo />
        <span className="connection-loader-spinner" aria-hidden="true" />
        <p>{message}</p>
        <small>Preparing your nutrition workspace</small>
      </div>
    </main>
  );
}
