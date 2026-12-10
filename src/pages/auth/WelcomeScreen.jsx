import { ArrowRight } from 'lucide-react';
import { Logo } from '../../components/ui/Logo.jsx';

export function WelcomeScreen({ onContinue }) {
  return (
    <section className="welcome-screen" aria-labelledby="welcome-title">
      <div className="welcome-shell">
        <header className="welcome-brand">
          <Logo compact />
        </header>

        <div className="welcome-layout">
          <div className="welcome-copy">
            <h1 id="welcome-title">Welcome to OptiPath</h1>
            <p>Ready to track your calories?</p>
            <button className="welcome-continue" type="button" onClick={onContinue}>
              <span>Continue</span>
              <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="welcome-art">
            <img
              src="/model.png"
              alt="OptiPath food tracking illustration showing a meal with its nutrition details"
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
