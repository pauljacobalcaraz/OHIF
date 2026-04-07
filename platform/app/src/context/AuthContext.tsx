import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  auth,
  AuthUser,
  clearTokens,
  getAccessToken,
  setTokens,
} from '../api/viewerApi';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AuthContextValue {
  user:      AuthUser | null;
  loading:   boolean;
  login:     (username: string, password: string) => Promise<void>;
  register:  (username: string, email: string, password: string) => Promise<void>;
  logout:    () => Promise<void>;
}

// ── Context ───────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue>({
  user:     null,
  loading:  true,
  login:    async () => {},
  register: async () => {},
  logout:   async () => {},
});

// ── Provider ──────────────────────────────────────────────────────────────────

export function ViewerAuthProvider({ children }: { children: React.ReactNode }) {
  const [user,    setUser]    = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Re-hydrate from stored token on first render
  useEffect(() => {
    if (!getAccessToken()) { setLoading(false); return; }
    auth.me()
      .then(({ user }) => setUser(user))
      .catch(() => clearTokens())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const data = await auth.login(username, password);
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    const data = await auth.register(username, email, password);
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    await auth.logout().catch(() => {});
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useViewerAuth(): AuthContextValue {
  return useContext(AuthContext);
}
