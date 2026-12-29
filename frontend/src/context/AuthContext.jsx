import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AUTH_EXPIRED_EVENT, TOKEN_KEY, authAPI, getErrorMessage } from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const startSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
  }, []);

  // Restore the session on first load.
  useEffect(() => {
    const restore = async () => {
      if (!localStorage.getItem(TOKEN_KEY)) {
        setLoading(false);
        return;
      }
      try {
        const res = await authAPI.getProfile();
        setUser(res.data.user);
      } catch {
        clearSession();
      } finally {
        setLoading(false);
      }
    };
    restore();
  }, [clearSession]);

  // React to 401 responses from anywhere in the app.
  useEffect(() => {
    const onExpired = () => {
      if (localStorage.getItem(TOKEN_KEY)) {
        clearSession();
        addToast('Your session has expired. Please sign in again.', 'warning');
      }
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [clearSession, addToast]);

  const login = useCallback(
    async (email, password) => {
      try {
        const res = await authAPI.login({ email, password });
        startSession(res.data);
        addToast(`Welcome back, ${res.data.user.name}!`, 'success');
        return { success: true };
      } catch (error) {
        const message = getErrorMessage(error, 'Login failed');
        addToast(message, 'error');
        return { success: false, message };
      }
    },
    [startSession, addToast]
  );

  const register = useCallback(
    async (name, email, password) => {
      try {
        const res = await authAPI.register({ name, email, password });
        startSession(res.data);
        addToast('Account created successfully!', 'success');
        return { success: true };
      } catch (error) {
        const message = getErrorMessage(error, 'Registration failed');
        addToast(message, 'error');
        return { success: false, message };
      }
    },
    [startSession, addToast]
  );

  const logout = useCallback(() => {
    clearSession();
    addToast('Signed out.', 'info');
  }, [clearSession, addToast]);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      startSession,
      clearSession,
      setUser,
    }),
    [user, loading, login, register, logout, startSession, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
