'use client';

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { User } from '@finvault/shared';
import { api, setAccessToken, refreshSession } from './api';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  /** false hasta que termina el primer intento de restaurar sesión. */
  isReady: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setSession: (user: User, token: string) => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const setSession = useCallback((nextUser: User, token: string) => {
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const updateUser = useCallback((nextUser: User) => setUser(nextUser), []);

  // Al montar, intentamos restaurar la sesión con la cookie de refresh.
  useEffect(() => {
    let active = true;
    void (async () => {
      const token = await refreshSession();
      if (active && token) {
        try {
          const { data } = await api.get<{ user: User }>('/auth/me');
          if (active) setUser(data.user);
        } catch {
          /* sin sesión */
        }
      }
      if (active) setIsReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setIsLoading(true);
      try {
        const { data } = await api.post<{ accessToken: string; user: User }>('/auth/login', {
          email,
          password,
        });
        setSession(data.user, data.accessToken);
      } finally {
        setIsLoading(false);
      }
    },
    [setSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      setIsLoading(true);
      try {
        await api.post('/auth/register', { name, email, password });
        // Tras registrarse, iniciamos sesión automáticamente.
        const { data } = await api.post<{ accessToken: string; user: User }>('/auth/login', {
          email,
          password,
        });
        setSession(data.user, data.accessToken);
      } finally {
        setIsLoading(false);
      }
    },
    [setSession],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isReady, login, register, logout, setSession, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  }
  return ctx;
}
