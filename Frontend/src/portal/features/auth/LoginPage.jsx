import { ArrowRight, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider.jsx';
import { roleHome, roleLabel } from '../../hooks/useRoleRoute.js';

export default function LoginPage() {
  const { user, isLoading, authError, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const signedInUser = await signIn(email.trim(), password);
      navigate(roleHome[signedInUser.role], { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Sign in failed. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="landing-wrap login-wrap">
      <header className="landing-nav">
        <strong className="login-brand">IQ Fashion School</strong>
        <span className="status-pill"><i /> Secure portal</span>
      </header>
      <section className="login-content">
        {isLoading ? (
          <div className="route-loading" role="status">Checking your session…</div>
        ) : user ? (
          <>
            <span className="eyebrow">WELCOME BACK</span>
            <h1>Continue to your workspace</h1>
            <p>Signed in as {user.name} · {roleLabel[user.role]}.</p>
            <button className="button button-primary" onClick={() => navigate(roleHome[user.role])}>
              Open workspace <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <>
            <span className="eyebrow">PORTAL SIGN IN</span>
            <h1>Sign in to IQ Fashion</h1>
            <p>Use the email address and password provided for your account.</p>
            {authError && <div className="form-error login-error" role="alert">{authError}</div>}
            {error && <div className="form-error login-error" role="alert">{error}</div>}
            <form className="account-form login-form" onSubmit={submit}>
              <label>Email address
                <input type="email" name="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
              </label>
              <label>Password
                <input type="password" name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={1024} />
              </label>
              <button className="button button-primary" type="submit" disabled={submitting}>
                <KeyRound size={15} /> {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </>
        )}
        <a className="login-home-link" href="/">Return to IQ Fashion home</a>
      </section>
    </main>
  );
}
