import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, clearStoredTokens, getStoredTokens, setStoredTokens } from './api';

export interface AuthBadge {
  badge: string;
  explanation: string;
}

export interface AuthUser {
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
  organizationId: string;
  organizationName: string;
  orgType: 'SUPPLIER' | 'PLANT' | 'LOGISTICS' | 'PLATFORM';
  city: string;
  verificationStatus: string;
  referralCode: string;
  roleKey: string;
  badges: AuthBadge[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  setSession: (accessToken: string, refreshToken: string, user: AuthUser) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AuthUser>('/auth/me');
      setUser(me);
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  const setSession = (accessToken: string, refreshToken: string, nextUser: AuthUser) => {
    setStoredTokens(accessToken, refreshToken);
    setUser(nextUser);
    setLoading(false);
  };

  const logout = async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // ignore logout error
    }
    clearStoredTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, setSession, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
