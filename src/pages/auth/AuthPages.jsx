import { Field, Logo, PrimaryButton } from '../../components/ui/index.jsx';
import { useRef, useState } from 'react';
import { Apple, Eye, EyeOff, Lock, Mail } from 'lucide-react';

export function AuthScreen({ screen, setScreen, onLogin, onBeginSignup, onForgotPassword, onVerifyCode, onResetPassword }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const codeRefs = useRef([]);

  async function run(action) {
    setError('');
    setNotice('');
    setBusy(true);
    try { await action(); }
    catch (err) { setError(err?.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    if (screen === 'login') {
      if (!email.trim() || !password) return setError('Enter your email and password.');
      return run(() => onLogin(email.trim(), password));
    }
    if (screen === 'signup') {
      if (!email.includes('@') || password.length < 8 || password !== confirm || !agree) {
        return setError('Enter a valid email, use at least 8 characters, confirm your password, and accept the privacy notice.');
      }
      return run(() => onBeginSignup({ email: email.trim(), password }));
    }
    if (screen === 'forgot-password') {
      if (!email.includes('@')) return setError('Enter a valid email address.');
      return run(async () => {
        const result = await onForgotPassword(email.trim());
        setNotice(result?.message || 'If the address is registered, a verification code will be sent.');
        setScreen('verify-code');
      });
    }
    if (screen === 'verify-code') {
      const verificationCode = code.join('');
      if (verificationCode.length !== 6) return setError('Enter the 6-digit verification code.');
      return run(async () => {
        await onVerifyCode({ email: email.trim(), code: verificationCode });
        setScreen('reset-password');
      });
    }
    if (screen === 'reset-password') {
      if (newPassword.length < 8 || newPassword !== confirm) return setError('Use at least 8 characters and make sure both passwords match.');
      return run(async () => {
        await onResetPassword(newPassword);
        setPassword(''); setConfirm(''); setNewPassword(''); setCode(['', '', '', '', '', '']);
        setNotice('Your password has been updated. Sign in with your new password.');
        setScreen('login');
      });
    }
  }

  const isSignup = screen === 'signup';
  const isRecovery = ['forgot-password', 'verify-code', 'reset-password'].includes(screen);
  return <div className="auth-screen">
    <div className="auth-brand"><Logo/></div>

    {screen === 'login' && <form className="auth-form" onSubmit={submit}>
      <Field label="Email" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" autoComplete="email"/>
      <label className="field"><span>Password</span><div className="field-control"><Lock size={15}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"/><button className="field-trailing" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></div></label>
      <div className="forgot-row"><button type="button" onClick={() => { setError(''); setScreen('forgot-password'); }}>Forgot password?</button></div>
      {error && <p className="inline-note" role="alert">{error}</p>}{notice && <p className="inline-note" role="status">{notice}</p>}
      <PrimaryButton type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</PrimaryButton>
      <button className="secondary-full" type="button" onClick={() => { setError(''); setNotice(''); setScreen('signup'); }}>Create Account</button>
      <div className="or-divider"><span/>OR<span/></div>
      <div className="social-row"><button type="button" onClick={() => setError('Google sign-in is not enabled for this API yet. Use your email and password.')}><b>G</b>&nbsp; Google</button><button type="button" onClick={() => setError('Apple sign-in is not enabled for this API yet. Use your email and password.')}><Apple size={14}/>&nbsp; Apple</button></div>
    </form>}

    {isSignup && <form className="auth-form signup-form" onSubmit={submit}>
      <Field label="Email" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" autoComplete="email"/>
      <label className="field"><span>Password</span><div className="field-control"><Lock size={15}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create password" autoComplete="new-password"/><button className="field-trailing" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></div><i className={`strength ${password.length >= 8 ? 'strong' : ''}`}/><small className="field-hint">{password.length >= 8 ? 'Password length requirement met' : 'Use at least 8 characters'}</small></label>
      <Field label="Confirm Password" icon={Lock} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm password" autoComplete="new-password"/>
      <label className="terms-row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}/><span>I agree to the <button type="button" onClick={() => setError('Please review the OptiPath Terms of Service and Privacy Notice before creating your account.')}>Terms of Service & Privacy Policy</button></span></label>
      {error && <p className="inline-note" role="alert">{error}</p>}
      <PrimaryButton type="submit" disabled={busy}>{busy ? 'Continuing…' : 'Create Account'}</PrimaryButton>
      <div className="or-divider"><span/>OR<span/></div>
      <div className="social-row"><button type="button" onClick={() => setError('Google sign-up is not enabled for this API yet.')}><b>G</b>&nbsp; Google</button><button type="button" onClick={() => setError('Apple sign-up is not enabled for this API yet.')}><Apple size={14}/>&nbsp; Apple</button></div>
      <p className="auth-bottom-note">Already have an account? <button type="button" onClick={() => setScreen('login')}>Log In</button></p>
    </form>}

    {isRecovery && <form className="auth-form recovery-form" onSubmit={submit}>
      {screen === 'forgot-password' && <><h2>Forgot password?</h2><p className="recovery-copy">Enter the email linked to your account to receive a password reset code.</p><Field label="Email address" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email address"/>{error && <p className="inline-note" role="alert">{error}</p>}<PrimaryButton type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send verification code'}</PrimaryButton></>}
      {screen === 'verify-code' && <><h2>Check your email</h2><p className="recovery-copy">Enter the 6-digit code sent to your email to reset your password.</p><label className="field"><span>Verification code</span><div className="code-inputs">{code.map((digit, i) => <input key={i} ref={(el) => codeRefs.current[i] = el} value={digit} maxLength={1} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} onChange={(e) => { const next = [...code]; next[i] = e.target.value.replace(/\D/g, '').slice(-1); setCode(next); if (next[i] && i < 5) codeRefs.current[i + 1]?.focus(); }} onKeyDown={(e) => { if (e.key === 'Backspace' && !digit && i > 0) codeRefs.current[i - 1]?.focus(); }}/>)}</div></label>{error && <p className="inline-note" role="alert">{error}</p>}<PrimaryButton type="submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify code'}</PrimaryButton><p className="recovery-foot">Didn't receive the email? Check your spam folder or <button type="button" onClick={() => run(async () => { await onForgotPassword(email.trim()); setNotice('A new code has been requested.'); })}>resend code</button>.</p></>}
      {screen === 'reset-password' && <><h2>Create a new password</h2><p className="recovery-copy">Choose a new password for your OptiPath account.</p><Field label="New password" icon={Lock} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password"/><Field label="Confirm new password" icon={Lock} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password"/>{error && <p className="inline-note" role="alert">{error}</p>}<PrimaryButton type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</PrimaryButton></>}
      {notice && <p className="inline-note" role="status">{notice}</p>}
      <button className="text-link" type="button" onClick={() => { setError(''); setScreen('login'); }}>Back to log in</button>
    </form>}
    <div className="home-indicator"/>
  </div>;
}
