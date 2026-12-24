import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { roles } from '../constants/roles';
import { Button } from '../components/ui';

export function RequireAuth() {
  const { user, loading, sessionError, retrySession, logout } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="empty-state" role="status">Restoring your secure session…</div>;
  }
  if (sessionError) {
    return (
      <div className="empty-state">
        <h3>Session verification unavailable</h3>
        <p>{sessionError} Check your connection, then try again.</p>
        <div className="action-stack">
          <Button onClick={retrySession}>Try again</Button>
          <Button variant="secondary" onClick={logout}>Sign out</Button>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function RequireRole({ allowed, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!allowed.includes(user.role) || !Object.values(roles).includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return children;
}
