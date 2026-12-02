import { Field, Logo, PrimaryButton } from '../../components/ui/index.jsx';
import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';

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

  useEffect(() => {
    const nextEmail = String(initialEmail || '').trim();
    if (nextEmail) setEmail((current) => current.trim() ? current : nextEmail);
  }, [initialEmail]);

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

  return (
    <div className="auth-screen">
      <div className="auth-brand"><Logo /></div>

      {screen === 'login' && (
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-heading">
            <h1>Welcome back</h1>
            <p>Sign in to continue your nutrition journey.</p>
          </div>
          <Field label="Email address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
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
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</PrimaryButton>
          <p className="auth-bottom-note">Don't have an account? <button type="button" onClick={() => { clearMessages(); setConfirm(''); setPassword(''); setScreen('signup'); }}>Create Account</button></p>
        </form>
      )}

      {screen === 'signup' && (
        <form className="auth-form signup-form" onSubmit={submit}>
          <div className="auth-heading">
            <h1>Create your account</h1>
            <p>Start with your email and a secure password.</p>
          </div>
          <Field label="Email address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          <label className="field">
            <span>Password</span>
            <div className="field-control">
              <Lock size={15} />
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" autoComplete="new-password" />
              <button className="field-trailing" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            </div>
            <i className={`strength ${password.length >= 8 ? 'strong' : ''}`} />
            <small className="field-hint">Use at least 8 characters.</small>
          </label>
          <Field label="Confirm password" icon={Lock} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter your password" autoComplete="new-password" />
          <label className="terms-row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I agree to the <button type="button" onClick={() => setError('Please review the OptiPath Terms of Service and Privacy Notice before creating your account.')}>Terms of Service &amp; Privacy Policy</button></span></label>
          {error && <p className="inline-note" role="alert">{error}</p>}
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Starting your account…' : 'Continue'}</PrimaryButton>
          <p className="auth-bottom-note">Already have an account? <button type="button" onClick={() => { clearMessages(); setScreen('login'); }}>Log In</button></p>
        </form>
      )}

      {screen === 'email-verified' && (
        <form className="auth-form recovery-form" onSubmit={submit}>
          <div className="auth-state-icon"><ShieldCheck size={26} /></div>
          <h1>Email verified successfully!</h1>
          <p className="recovery-copy">Your email address is confirmed. You’re ready to continue with OptiPath.</p>
          {error && <p className="inline-note" role="alert">{error}</p>}
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'Preparing your account…' : 'Continue'}</PrimaryButton>
          <button className="text-link" type="button" onClick={() => { clearMessages(); setPassword(''); setScreen('login'); }}>Back to sign in</button>
        </form>
      )}

      {isVerification && (
        <form className="auth-form recovery-form" onSubmit={submit}>
          <div className="auth-state-icon"><ShieldCheck size={25} /></div>
          <h1>Verify your email</h1>
          <p className="recovery-copy">{verificationNotice || 'Enter the 6-digit verification code to confirm that this email address belongs to you.'}</p>
          <p className="recovery-copy">Code sent to: <strong>{verificationEmail || 'Email address unavailable'}</strong></p>
          <label className="field"><span>Verification code</span><CodeFields value={code} onChange={setCode} inputRefs={codeRefs} /></label>
          {error && <p className="inline-note" role="alert">{error}</p>}
          {notice && <p className="inline-note" role="status">{notice}</p>}
          <PrimaryButton type="submit" disabled={busy || !codeIsComplete}>{busy ? 'Verifying…' : 'Verify Email'}</PrimaryButton>
          <p className="recovery-foot">Didn't receive the email? {cooldown > 0 ? `Request another code in ${cooldown}s.` : <button type="button" onClick={resendEmailVerification} disabled={busy}>Resend verification code</button>}</p>
          <button className="text-link" type="button" onClick={() => { clearMessages(); setPassword(''); setScreen('login'); }}>Back to sign in</button>
        </form>
      )}

      {isRecovery && (
        <form className="auth-form recovery-form" onSubmit={submit}>
          {screen === 'forgot-password' && <>
            <div className="auth-state-icon"><Mail size={24} /></div>
            <h1>Forgot password?</h1>
            <p className="recovery-copy">Enter the email linked to your account. We'll send a code so you can create a new password.</p>
            <Field label="Email address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            {error && <p className="inline-note" role="alert">{error}</p>}
            {notice && <p className="inline-note" role="status">{notice}</p>}
            <PrimaryButton type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Send verification code'}</PrimaryButton>
            <button className="text-link" type="button" onClick={() => { clearMessages(); setScreen('login'); }}>Back to sign in</button>
          </>}

          {screen === 'verify-code' && <>
            <div className="auth-state-icon"><Mail size={24} /></div>
            <h1>Check your email</h1>
            <p className="recovery-copy">Enter the 6-digit password reset code sent to <strong>{email}</strong>.</p>
            <label className="field"><span>Verification code</span><CodeFields value={code} onChange={setCode} inputRefs={codeRefs} /></label>
            {error && <p className="inline-note" role="alert">{error}</p>}
            {notice && <p className="inline-note" role="status">{notice}</p>}
            <PrimaryButton type="submit" disabled={busy || !codeIsComplete}>{busy ? 'Verifying…' : 'Verify Code'}</PrimaryButton>
            <p className="recovery-foot">Didn't receive the email? {cooldown > 0 ? `Request another code in ${cooldown}s.` : <button type="button" onClick={resendPasswordCode} disabled={busy}>Resend code</button>}</p>
            <button className="text-link" type="button" onClick={() => { clearMessages(); setScreen('forgot-password'); }}>Change email address</button>
          </>}

          {screen === 'reset-password' && <>
            <div className="auth-state-icon"><Lock size={24} /></div>
            <h1>Create a new password</h1>
            <p className="recovery-copy">Your email has been verified. Choose a new password for your OptiPath account.</p>
            <Field label="New password" icon={Lock} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
            <Field label="Confirm new password" icon={Lock} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            {error && <p className="inline-note" role="alert">{error}</p>}
            {notice && <p className="inline-note" role="status">{notice}</p>}
            <PrimaryButton type="submit" disabled={busy}>{busy ? 'Updating password…' : 'Update Password'}</PrimaryButton>
            <button className="text-link" type="button" onClick={() => { clearMessages(); setScreen('login'); }}>Back to sign in</button>
          </>}
        </form>
      )}
    </div>
  );
}
