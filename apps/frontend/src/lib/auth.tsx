import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, session, UNAUTHORIZED_EVENT } from "./api";
import type { User } from "./types";

type Status = "loading" | "authed" | "anon";
interface AuthCtx {
  user: User | null; status: Status;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => void; refresh: () => Promise<boolean>;
}
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  const refresh = useCallback(async () => {
    try {
      const { user } = await api<{ user: User }>("/api/me");
      setUser(user); setStatus("authed"); return true;
    } catch { setUser(null); setStatus("anon"); return false; }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const onUnauth = () => { setUser(null); setStatus("anon"); qc.clear(); };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauth);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauth);
  }, [qc]);

  const value = useMemo<AuthCtx>(() => ({
    user, status, refresh,
    signIn: async (email, password) => {
      const r = await api<{ token: string; user: User }>("/api/auth/signin", { method: "POST", body: { email, password } });
      session.setToken(r.token); setUser(r.user); setStatus("authed");
    },
    signUp: async (name, email, password) => {
      await api("/api/auth/signup", { method: "POST", body: { name, email, password } });
      const r = await api<{ token: string; user: User }>("/api/auth/signin", { method: "POST", body: { email, password } });
      session.setToken(r.token); setUser(r.user); setStatus("authed");
    },
    signOut: () => {
      // OAuth sessions live in an httpOnly cookie only the backend can clear.
      void api("/api/auth/signout", { method: "POST" }).catch(() => {});
      session.clear(); session.setWorkspace(null); setUser(null); setStatus("anon"); qc.clear(); },
  }), [user, status, refresh, qc]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
