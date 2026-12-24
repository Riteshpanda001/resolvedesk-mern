import axios from 'axios';

const TOKEN_KEY = 'resolvedesk.session-token';
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

export function getStoredToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token) {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    throw new Error('Browser session storage is unavailable. Enable it to sign in securely.');
  }
}

export function clearStoredToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getStoredToken()) {
      clearStoredToken();
      window.dispatchEvent(new Event('resolvedesk:unauthorized'));
    }
    return Promise.reject(error);
  },
);

export function responseData(response) {
  return response.data?.data;
}

export function getApiError(error) {
  if (!error?.response) {
    if (error?.message && error.message !== 'Network Error') return error.message;
    return error?.code === 'ECONNABORTED'
      ? 'The server took too long to respond. Please try again.'
      : 'Unable to connect to ResolveDesk. Check your connection and try again.';
  }
  const message = error.response.data?.error?.message;
  const details = error.response.data?.error?.details;
  if (Array.isArray(details) && details.length) {
    return details.map((item) => item.msg || item.message).filter(Boolean).join(' ');
  }
  if (message) return message;
  if (error.response.status === 429) return 'Too many requests. Please wait and try again.';
  if (error.response.status >= 500) return 'ResolveDesk is temporarily unavailable. Please try again later.';
  return 'The request could not be completed.';
}

export default api;
