// ============================================================================
// Auth Context — Manages auth state across the application
// ============================================================================

import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('referral_user');
    const token = localStorage.getItem('referral_token');
    if (stored && token) {
      setUser(JSON.parse(stored));
      // Refresh profile
      api.get('/auth/profile').then(res => {
        setUser(res.data.user);
        localStorage.setItem('referral_user', JSON.stringify(res.data.user));
      }).catch(() => {}).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('referral_token', res.data.token);
    localStorage.setItem('referral_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data;
  };

  const register = async (data) => {
    const res = await api.post('/auth/register', data);
    localStorage.setItem('referral_token', res.data.token);
    localStorage.setItem('referral_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('referral_token');
    localStorage.removeItem('referral_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
