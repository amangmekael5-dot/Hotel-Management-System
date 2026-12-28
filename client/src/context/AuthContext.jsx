import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { settingsService } from '../services/settingsService';
import { clearStoredToken, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [branding, setBranding] = useState({
    hotel_name: 'Aurelia Grand Hotel',
    tagline: 'Luxury Hospitality',
    logo_url: '/logo.png',
    currency_symbol: '$',
    currency_code: 'USD',
  });
  const [loading, setLoading] = useState(true);

  const loadBranding = useCallback(async () => {
    try {
      const res = await settingsService.getBranding();
      if (res?.data) setBranding((prev) => ({ ...prev, ...res.data }));
    } catch {
      // Keep default branding if API is offline
    }
  }, []);

  useEffect(() => {
    loadBranding();
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    authService
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        clearStoredToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [loadBranding]);

  const login = async ({ email, password, rememberMe }) => {
    const res = await authService.login({ email, password, rememberMe });
    setStoredToken(res.token, rememberMe);
    setUser(res.user);
    return res;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    setStoredToken(res.token, true);
    setUser(res.user);
    return res;
  };

  const logout = () => {
    clearStoredToken();
    setUser(null);
  };

  const can = useCallback(
    (moduleName, action = 'read') => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      const perm = user.permissions?.[moduleName];
      if (perm === true) return true;
      if (Array.isArray(perm) && perm.includes(action)) return true;
      return false;
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        branding,
        setBranding,
        loadBranding,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
