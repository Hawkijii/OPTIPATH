import { Field, Logo, PrimaryButton } from '../../components/ui/index.jsx';
import { useEffect, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Lock, Mail } from 'lucide-react';

function CodeFields({ value, onChange, inputRefs }) {
  return (
    <div className="code-inputs" role="group" aria-label="Six-digit verification code">
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { inputRefs.current[index] = element; }}
          aria-label={`Verification digit ${index + 1}`}
          value={digit}
          maxLength={1}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          onChange={(event) => {
            const next = [...value];
            next[index] = event.target.value.replace(/\D/g, '').slice(-1);
            onChange(next);
            if (next[index] && index < 5) inputRefs.current[index + 1]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && !digit && index > 0) inputRefs.current[index - 1]?.focus();
            if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
            if (event.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus();
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
            if (!pasted) return;
            event.preventDefault();
            onChange(Array.from({ length: 6 }, (_, i) => pasted[i] || ''));
            inputRefs.current[Math.min(pasted.length, 5)]?.focus();
          }}
        />
      ))}
    </div>
  );
}

export function AuthScreen({
  screen,
  setScreen,
  initialEmail = '',
  onLogin,
  onBeginSignup,
  onForgotPassword,
  onVerifyCode,
  onResetPassword,
  onVerifyEmail,
  onResendVerification,
  onContinueAfterVerification,
  verificationNotice = '',
}) {
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const codeRefs = useRef([]);
  const [welcomeDismissed, setWelcomeDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem('optipath-welcome-seen') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);


  function clearMessages() {
    setError('');
    setNotice('');
  }

  async function run(action) {
    clearMessages();
    setBusy(true);
    try {
      return await action();
    } catch (err) {
      if (screen === 'login' && (err?.code === 'INVALID_CREDENTIALS' || err?.status === 401)) {
        setError('The email or password is incorrect. Please try again.');
        return null;
      }
      if (screen === 'login' && err?.code === 'EMAIL_NOT_VERIFIED') {
        setCode(['', '', '', '', '', '']);
        setScreen('verify-email');
        setNotice('Your email address is not verified yet. Enter the code from your inbox or request another one.');
        return null;
      }
      setError(err?.message || 'Something went wrong. Please try again.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();

    if (screen === 'login') {
      if (!email.trim() || !password) return setError('Enter your email and password.');
      await run(() => onLogin(email.trim(), password));
      return;
    }

    if (screen === 'signup') {
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
      if (!validEmail || password.length < 8 || password !== confirm || !agree) {
        return setError('Enter a valid email, use at least 8 characters, confirm your password, and accept the privacy notice.');
      }
      await run(() => onBeginSignup({ email: email.trim(), password }));
      return;
    }

    if (screen === 'verify-email') {
      const verificationCode = code.join('');
      if (!isValidEmail(verificationEmail)) return setError('We could not find the email address for this verification. Go back to sign in and start again, or contact your project team.');
      if (verificationCode.length !== 6) return setError('Enter the 6-digit code sent to your email.');
      setEmail(verificationEmail);
      await run(async () => {
        await onVerifyEmail({ email: verificationEmail, code: verificationCode });
        setCode(['', '', '', '', '', '']);
        setNotice('Your email address has been confirmed. Continue to your OptiPath account.');
        setScreen('email-verified');
      });
      return;
    }

    if (screen === 'email-verified') {
      await run(async () => onContinueAfterVerification(email.trim(), password));
      return;
    }

    if (screen === 'forgot-password') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
      await run(async () => {
        const result = await onForgotPassword(email.trim());
        setNotice(result?.message || 'If the address is registered, a verification code will be sent.');
        setCode(['', '', '', '', '', '']);
        setCooldown(60);
        setScreen('verify-code');
      });
      return;
    }

    if (screen === 'verify-code') {
      const verificationCode = code.join('');
      if (verificationCode.length !== 6) return setError('Enter the 6-digit verification code.');
      await run(async () => {
        await onVerifyCode({ email: email.trim(), code: verificationCode });
        setCode(['', '', '', '', '', '']);
        setScreen('reset-password');
      });
      return;
    }

    if (screen === 'reset-password') {
      if (newPassword.length < 8 || newPassword !== confirm) return setError('Use at least 8 characters and make sure both passwords match.');
      await run(async () => {
        await onResetPassword(newPassword);
        setPassword('');
        setConfirm('');
        setNewPassword('');
        setCode(['', '', '', '', '', '']);
        setNotice('Your password has been updated. Sign in with your new password.');
        setScreen('login');
      });
    }
  }

  async function resendEmailVerification() {
    if (cooldown > 0 || busy) return;
    if (!isValidEmail(verificationEmail)) return setError('We could not find the email address for this verification. Go back to sign in and start again, or contact your project team.');
    setEmail(verificationEmail);
    await run(async () => {
      const result = await onResendVerification(verificationEmail);
      setNotice(result?.message || 'If an unverified account matches this email, a new code will be sent.');
      setCooldown(Math.max(60, Number(result?.retryAfterSeconds) || 0));
      setCode(['', '', '', '', '', '']);
    });
  }

  async function resendPasswordCode() {
    if (cooldown > 0 || busy) return;
    await run(async () => {
      const result = await onForgotPassword(email.trim());
      setNotice(result?.message || 'If the address is registered, a new code will be sent.');
      setCooldown(Math.max(60, Number(result?.retryAfterSeconds) || 0));
      setCode(['', '', '', '', '', '']);
    });
  }

  const isRecovery = ['forgot-password', 'verify-code', 'reset-password'].includes(screen);
  const isVerification = screen === 'verify-email';
  const codeIsComplete = code.every((digit) => digit.length === 1);
  const verificationEmail = String(email || initialEmail || '').trim().toLowerCase();
  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const clock = `${String(Math.floor(cooldown / 60)).padStart(2, '0')}:${String(cooldown % 60).padStart(2, '0')}`;
  const strengthLevel = password.length < 8 ? 0 : (/\d/.test(password) && /[^A-Za-z0-9]/.test(password) ? 3 : (/\d|[^A-Za-z0-9]/.test(password) ? 2 : 1));
  const strengthLabel = ['Too short', 'Weak', 'Medium', 'Strong'][strengthLevel];

  function continueFromWelcome() {
    try {
      window.sessionStorage.setItem('optipath-welcome-seen', '1');
    } catch {
      // The intro still dismisses for the current render if storage is unavailable.
    }
    setWelcomeDismissed(true);
  }

  if (screen === 'login' && !initialEmail && !welcomeDismissed) {
    return (
      <section className="welcome-intro" aria-labelledby="welcome-intro-title">
        <header className="welcome-intro__brand">
          <Logo compact />
        </header>
        <div className="welcome-intro__content">
          <div className="welcome-intro__copy">
            <h1 id="welcome-intro-title">Welcome to OptiPath</h1>
            <p>Ready to track your calories?</p>
            <button className="welcome-intro__continue" type="button" onClick={continueFromWelcome}>
              <span>Continue</span>
              <span className="welcome-intro__arrow" aria-hidden="true">→</span>
            </button>
          </div>
          <div className="welcome-intro__art" aria-hidden="true">
            <img src="/model.png" alt="" width="864" height="1152" fetchPriority="high" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="auth-screen">
      <div className="auth-brand"><Logo /></div>

      {screen === 'login' && (
        <form className="auth-form login-form" onSubmit={submit}>
          <Field label="Email" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          <label className="field">
            <span>Password</span>
            <div className="field-control">
              <Lock size={15} />
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" />
              <button className="field-trailing" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            </div>
          </label>
          <div className="forgot-row"><button type="button" onClick={() => { clearMessages(); setScreen('forgot-password'); }}>Forgot password?</button></div>
          {error && <p className="inline-note" role="alert">{error}</p>}
          {notice && <p className="inline-note" role="status">{notice}</p>}
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</PrimaryButton>
          <button className="auth-secondary-action" type="button" onClick={() => { clearMessages(); setConfirm(''); setPassword(''); setScreen('signup'); }}>Create Account</button>
        </form>
      )}

      {screen === 'signup' && (
        <form className="auth-form signup-form" onSubmit={submit}>
          <Field label="Email" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          <label className="field">
            <span>Password</span>
            <div className="field-control">
              <Lock size={15} />
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" autoComplete="new-password" />
              <button className="field-trailing" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            </div>
          </label>
          <div className="strength-meter" aria-live="polite">
            <div className="strength-meter-head"><span>Password Strength</span><b className={`level-${strengthLevel}`}>{password ? strengthLabel : ''}</b></div>
            <div className="strength-meter-bars" aria-hidden="true"><i className={strengthLevel >= 1 ? `on level-${strengthLevel}` : ''} /><i className={strengthLevel >= 2 ? `on level-${strengthLevel}` : ''} /><i className={strengthLevel >= 3 ? `on level-${strengthLevel}` : ''} /></div>
            <small className="field-hint">Use at least 8 characters.</small>
          </div>
          <Field label="Confirm Password" icon={Lock} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm Password" autoComplete="new-password" />
          <label className="terms-row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I agree to the <button type="button" onClick={() => setError('Please review the OptiPath Terms of Service and Privacy Notice before creating your account.')}>Terms of Service &amp; Privacy Policy</button></span></label>
          {error && <p className="inline-note" role="alert">{error}</p>}
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Starting your account…' : 'Create Account'}</PrimaryButton>
          <p className="auth-bottom-note auth-bottom-pinned">Already have an account? <button type="button" onClick={() => { clearMessages(); setScreen('login'); }}>Log in</button></p>
        </form>
      )}

      {screen === 'email-verified' && (
        <form className="auth-form recovery-form" onSubmit={submit}>
          <div className="auth-state-icon success"><Check size={22} strokeWidth={3} /></div>
          <h1>Email Address Verified Successfully!</h1>
          <p className="recovery-copy">Your email address is confirmed. You’re ready to continue with OptiPath.</p>
          {error && <p className="inline-note" role="alert">{error}</p>}
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Preparing your account…' : 'Continue'}</PrimaryButton>
        </form>
      )}

      {isVerification && (
        <form className="auth-form recovery-form" onSubmit={submit}>
          <h1>Check your email</h1>
          <p className="recovery-copy">{verificationNotice || 'Enter the 6-digit code sent to your email to verify your account.'}</p>
          <p className="recovery-copy recovery-email">Code sent to: <strong>{verificationEmail || 'Email address unavailable'}</strong></p>
          <label className="field"><span>Verification code</span><CodeFields value={code} onChange={setCode} inputRefs={codeRefs} /></label>
          {error && <p className="inline-note" role="alert">{error}</p>}
          {notice && <p className="inline-note" role="status">{notice}</p>}
          <PrimaryButton type="submit" disabled={busy || !codeIsComplete}>{busy ? 'Verifying…' : 'Verify code'}</PrimaryButton>
          <p className="recovery-foot">Didn't receive the email? Check your spam folder or resend the code.</p>
          <button className="text-link resend-link" type="button" onClick={resendEmailVerification} disabled={busy || cooldown > 0}>Resend Code</button>
          {cooldown > 0 && <p className="recovery-foot">Request a new code in {clock}</p>}
          <button className="text-link" type="button" onClick={() => { clearMessages(); setPassword(''); setScreen('login'); }}>Back to log in</button>
        </form>
      )}

      {isRecovery && (
        <form className="auth-form recovery-form" onSubmit={submit}>
          {screen === 'forgot-password' && <>
            <h1>Forgot password?</h1>
            <p className="recovery-copy">Enter the email linked to your account to receive a password reset code.</p>
            <Field label="Email address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email address" autoComplete="email" />
            {error && <p className="inline-note" role="alert">{error}</p>}
            {notice && <p className="inline-note" role="status">{notice}</p>}
            <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Send verification code'}</PrimaryButton>
            <p className="recovery-foot">If this email matches an OptiPath account, we'll send a verification code. Use it to verify your identity and reset your password.</p>
            <button className="text-link" type="button" onClick={() => { clearMessages(); setScreen('login'); }}>Back to log in</button>
          </>}

          {screen === 'verify-code' && <>
            <h1>Check your email</h1>
            <p className="recovery-copy">Enter the 6-digit code sent to <strong>{email}</strong> to reset your password.</p>
            <label className="field"><span>Verification code</span><CodeFields value={code} onChange={setCode} inputRefs={codeRefs} /></label>
            {error && <p className="inline-note" role="alert">{error}</p>}
            {notice && <p className="inline-note" role="status">{notice}</p>}
            <PrimaryButton type="submit" disabled={busy || !codeIsComplete}>{busy ? 'Verifying…' : 'Verify code'}</PrimaryButton>
            <p className="recovery-foot">Didn't receive the email? Check your spam folder or resend the code.</p>
            <button className="text-link resend-link" type="button" onClick={resendPasswordCode} disabled={busy || cooldown > 0}>Resend Code</button>
            {cooldown > 0 && <p className="recovery-foot">Request a new code in {clock}</p>}
            <button className="text-link" type="button" onClick={() => { clearMessages(); setScreen('forgot-password'); }}>Back to log in</button>
          </>}

          {screen === 'reset-password' && <>
            <span className="verified-tag">EMAIL VERIFIED</span>
            <h1>Set New Password</h1>
            <p className="recovery-copy">Your email is verified. Create a new password to keep your account secure.</p>
            <label className="field"><span>New password</span><div className="field-control"><input type={showPassword ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter new password" autoComplete="new-password" /><button className="field-show" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
            <label className="field"><span>Confirm new password</span><div className="field-control"><input type={showPassword ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter new password" autoComplete="new-password" /><button className="field-show" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></div><small className="field-hint">Use at least 8 characters.</small></label>
            {error && <p className="inline-note" role="alert">{error}</p>}
            {notice && <p className="inline-note" role="status">{notice}</p>}
            <PrimaryButton type="submit" disabled={busy}>{busy ? 'Updating password…' : 'Reset password'}</PrimaryButton>
            <button className="text-link" type="button" onClick={() => { clearMessages(); setScreen('login'); }}>Back to sign in</button>
          </>}
        </form>
      )}
    </div>
  );
}
