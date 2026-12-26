import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginUser, signupUser } from '../services/authService';
import {
  clearAuthStorage,
  getStoredToken,
  getStoredUser,
  setStoredToken,
  setStoredUser,
} from '../utils/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(null);

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken || null);
    setUser(nextUser || null);
    setStoredToken(nextToken || null);
    setStoredUser(nextUser || null);
    setSessionExpiredNotice(null);
  }, []);

  const logout = useCallback((notice = null) => {
    setToken(null);
    setUser(null);
    clearAuthStorage();
    setSessionExpiredNotice(notice);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      if (getStoredToken()) {
        logout('Your session has expired. Please log in again.');
      }
    };
    window.addEventListener('krikbuzz:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('krikbuzz:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = useCallback(
    async ({ email, password }) => {
      const response = await loginUser({ email, password });
      if (!response?.token) {
        throw new Error('Server response did not include an authentication token.');
      }
      persistSession(response.token, response.user || { email });
      return response;
    },
    [persistSession]
  );

  const signup = useCallback(
    async ({ name, email, password }) => {
      const response = await signupUser({ name, email, password });
      if (!response?.token) {
        throw new Error('Server response did not include an authentication token.');
      }
      persistSession(response.token, response.user || { name, email });
      return response;
    },
    [persistSession]
  );

  const clearSessionNotice = useCallback(() => {
    setSessionExpiredNotice(null);
  }, []);

  const isAuthenticated = Boolean(token);
  const role = String(user?.role || '').toLowerCase();
  const isAdmin = role === 'admin';

  const value = useMemo(
    () => ({
      token,
      user,
      role,
      isAdmin,
      isAuthenticated,
      sessionExpiredNotice,
      clearSessionNotice,
      login,
      signup,
      logout,
    }),
    [token, user, role, isAdmin, isAuthenticated, sessionExpiredNotice, clearSessionNotice, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
