import { Component } from 'react';

/** Keeps an unexpected page render error from blanking the entire prototype. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Replace with a privacy-safe telemetry service only after consent and backend setup.
    console.error('OptiPath interface error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-error-fallback" role="alert">
          <div className="logo-lockup"><span className="logo-mark"><span>O</span><b>P</b></span><span className="logo-word">OPTIPATH</span></div>
          <h1>Something went wrong</h1>
          <p>OptiPath could not display this screen. Your account data remains on the server. Reload the application to try again.</p>
          <button onClick={() => window.location.reload()}>Reload OptiPath</button>
        </main>
      );
    }
    return this.props.children;
  }
}
