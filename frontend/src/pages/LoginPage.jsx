import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LifeBuoy, LogIn } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { getApiError } from '../services/http';
import { Button } from '../components/ui';

export function LoginPage() {
  const { login, user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid work email address.');
      return;
    }
    if (!password || new TextEncoder().encode(password).length > 72) {
      setError(password ? 'Password must not exceed 72 UTF-8 bytes.' : 'Enter your password.');
      return;
    }
    setBusy(true);
    try {
      await login({ email: email.trim(), password });
      toast.success('Welcome back.');
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Link to="/" className="sidebar-brand" style={{ padding: 0 }}>
          <span className="brand-mark"><LifeBuoy size={19} /></span>
          <span>ResolveDesk</span>
        </Link>
        <div>
          <h1>Reliable support starts with a clear view.</h1>
          <p>Manage IT requests and cloud incidents in one secure workspace built for your support team.</p>
        </div>
        <span style={{ color: '#64748b', fontSize: 11 }}>ResolveDesk · IT Helpdesk &amp; Cloud Incident Management</span>
      </aside>
      <main className="auth-panel">
        <section className="auth-card">
          <h2>Sign in to ResolveDesk</h2>
          <p>Use your account to continue to your support workspace.</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            <label className="field">
              <span className="field-label">Work email</span>
              <input className="input" type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <Button type="submit" icon={LogIn} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </form>
          <div className="auth-footer">New to ResolveDesk? <Link to="/register">Create an employee account</Link></div>
        </section>
      </main>
    </div>
  );
}
