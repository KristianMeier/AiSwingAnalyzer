import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import { api, ApiError, setApiToken, setOnUnauthorized } from "./api";
import type { AuthResponse, User } from "./types";
import { identifyIapUser } from "./iap";

const TOKEN_KEY = "swinganalyzer.token";

interface AuthState {
  /** true until the stored token has been checked */
  loading: boolean;
  user: User | null;
  login(email: string, password: string): Promise<void>;
  register(email: string, password: string): Promise<void>;
  /** Try the app without an account: one free analysis. */
  guest(): Promise<void>;
  /** A guest creates an account and keeps their analyses. */
  upgrade(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  /** Re-reads the account (credits change after an analysis, chat or a purchase). */
  refreshUser(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  const clear = useCallback(async () => {
    setApiToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      setUser(await api<User>("/api/account"));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) await clear();
    }
  }, [clear]);

  useEffect(() => {
    setOnUnauthorized(() => void clear());
    (async () => {
      const stored = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
      if (stored) {
        setApiToken(stored);
        await refreshUser();
      }
      setLoading(false);
    })();
    return () => setOnUnauthorized(null);
  }, [clear, refreshUser]);

  // In-app purchases are made as this user, so RevenueCat's webhook credits the right account.
  useEffect(() => {
    void identifyIapUser(user?.id ?? null);
  }, [user?.id]);

  const signIn = useCallback(async (res: AuthResponse) => {
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setApiToken(res.token);
    setUser(res.user);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      user,
      login: async (email, password) => signIn(await api<AuthResponse>("/api/mobile/login", { body: { email, password } })),
      register: async (email, password) => signIn(await api<AuthResponse>("/api/mobile/register", { body: { email, password } })),
      guest: async () => signIn(await api<AuthResponse>("/api/mobile/guest", { body: {} })),
      upgrade: async (email, password) => signIn(await api<AuthResponse>("/api/mobile/upgrade", { body: { email, password } })),
      logout: clear,
      refreshUser,
    }),
    [loading, user, signIn, clear, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
