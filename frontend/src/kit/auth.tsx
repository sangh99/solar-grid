import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { api, tokenStore } from "../api/client";
import type { User } from "../api/types";

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!tokenStore.get()) { setReady(true); return; }
    api.me().then(setUser).catch(() => tokenStore.clear()).finally(() => setReady(true));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const { token, user: next } = await api.login(username, password);
    tokenStore.set(token);
    setUser(next);
    return next;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function homeFor(user: User | null): string {
  if (!user) return "/sign-in";
  return user.role === "admin" ? "/admin-dashboard" : "/applicant-applications";
}

export function RequireAuth({ children, role }: { children: ReactNode; role?: "applicant" | "admin" }) {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const denied = ready && (!user || (role && user.role !== role));
  useEffect(() => {
    if (denied) navigate(homeFor(user), { replace: true });
  }, [denied, navigate, user]);
  if (!ready || denied) {
    return <div className="p-10 text-sm text-muted-foreground">Loading workspace…</div>;
  }
  return <>{children}</>;
}
