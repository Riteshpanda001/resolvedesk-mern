import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LifeBuoy, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui';
import { getApiError } from '../services/http';

function passwordError(value) {
  if (new TextEncoder().encode(value).length > 72) return 'Password must not exceed 72 UTF-8 bytes.';
  if (value.length < 12) return 'Password must be at least 12 characters long.';
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return 'Include a lowercase letter, uppercase letter, number, and special character.';
  }
  return '';
}

export function RegisterPage() {
  const { register, user, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', department: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));

  if (!loading && user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!form.name.trim() || form.name.trim().length > 100) {
      setError('Enter your name (up to 100 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) || form.email.length > 254) {
      setError('Enter a valid email address.');
      return;
    }
    const passwordMessage = passwordError(form.password);
    if (passwordMessage) {
      setError(passwordMessage);
      return;
    }
    if (!form.department.trim() || form.department.trim().length > 80) {
      setError('Enter your department (up to 80 characters).');
      return;
    }
    setBusy(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        department: form.department.trim(),
      });
      toast.success('Account created. Sign in to continue.');
      navigate('/login', { replace: true, state: { email: form.email.trim() } });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Link to="/login" className="sidebar-brand" style={{ padding: 0 }}>
          <span className="brand-mark"><LifeBuoy size={19} /></span>
          <span>ResolveDesk</span>
        </Link>
        <div>
          <h1>Get support with less friction.</h1>
          <p>Create an employee account to submit requests and follow your incident updates.</p>
        </div>
        <span style={{ color: '#64748b', fontSize: 11 }}>Employee registration only</span>
      </aside>
      <main className="auth-panel">
        <section className="auth-card">
          <h2>Create your account</h2>
          <p>Registration creates an employee account. Engineer and administrator access is managed by an administrator.</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            <label className="field">
              <span className="field-label">Full name</span>
              <input className="input" autoComplete="name" required maxLength={100} value={form.name} onChange={set('name')} />
            </label>
            <label className="field">
              <span className="field-label">Work email</span>
              <input className="input" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set('email')} />
            </label>
            <label className="field">
              <span className="field-label">Department</span>
              <input className="input" autoComplete="organization-title" required maxLength={80} value={form.department} onChange={set('department')} />
            </label>
            <div className="field">
              <label className="field-label" htmlFor="registration-password">Password</label>
              <input id="registration-password" className="input" type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} aria-describedby="password-hint" />
              <span id="password-hint" className="table-secondary">12+ characters, mixed case, a number and a symbol; maximum 72 UTF-8 bytes.</span>
            </div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <Button type="submit" icon={UserPlus} disabled={busy}>{busy ? 'Creating account…' : 'Create employee account'}</Button>
          </form>
          <div className="auth-footer">Already have an account? <Link to="/login">Sign in</Link></div>
        </section>
      </main>
    </div>
  );
}
