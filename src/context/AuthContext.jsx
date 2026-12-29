import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, setStoredToken, getStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function portalDestination(user, from) {
  const home = user.role === 'admin' ? '/admin' : '/area';
  return typeof from === 'string' && (from === home || from.startsWith(home + '/')) ? from : home;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const token = getStoredToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const data = await apiRequest('/api/auth/me');
      setUser(data.user || null);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const startSession = useCallback(async (path, body) => {
    const data = await apiRequest(path, { method: 'POST', body });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback((email, password) => startSession('/api/auth/login', { email, password }), [startSession]);
  const register = useCallback((profile) => startSession('/api/auth/register', profile), [startSession]);

  const updateProfile = useCallback(async (profile) => {
    const data = await apiRequest('/api/auth/profile', { method: 'PATCH', body: profile });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateProfile, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
