import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authService } from '../services/auth';
import { clearStoredToken, getStoredToken, storeToken } from '../services/http';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [sessionError, setSessionError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setSessionError(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      logout();
      toast.error('Your session has expired. Please sign in again.');
    };
    window.addEventListener('resolvedesk:unauthorized', onUnauthorized);
    return () => window.removeEventListener('resolvedesk:unauthorized', onUnauthorized);
  }, [logout]);

  useEffect(() => {
    let active = true;
    const savedToken = getStoredToken();
    if (!savedToken) return () => { active = false; };
    authService.me()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error) => {
        if (active && error.response?.status !== 401) {
          setSessionError('ResolveDesk could not verify your session.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [retryCount]);

  const login = useCallback(async (credentials) => {
    const result = await authService.login(credentials);
    storeToken(result.token);
    setToken(result.token);
    setUser(result.user);
    setSessionError(null);
    return result.user;
  }, []);

  const register = useCallback(async (details) => authService.register(details), []);
  const retrySession = useCallback(() => {
    setSessionError(null);
    setLoading(true);
    setRetryCount((count) => count + 1);
  }, []);

  const value = useMemo(() => ({
    user,
    token,
    loading,
    sessionError,
    login,
    register,
    logout,
    retrySession,
  }), [user, token, loading, sessionError, login, register, logout, retrySession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
