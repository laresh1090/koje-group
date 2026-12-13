"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  auth as authApi,
  clearToken,
  getToken,
  setToken,
  type User,
} from "@/utils/api";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  /** Adopt a session from a response that already carries a user + token. */
  adopt: (user: User, token: string) => void;
  logout: () => Promise<void>;
  isAdmin: boolean;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, if we have a token, resolve the current user.
  useEffect(() => {
    let active = true;
    const token = getToken();

    if (!token) {
      // Resolve loading on the next tick (avoids a synchronous setState in the
      // effect body) so first paint stays consistent.
      Promise.resolve().then(() => active && setLoading(false));
      return () => {
        active = false;
      };
    }

    authApi
      .me()
      .then((u) => active && setUser(u))
      .catch(() => {
        // Clear the user too, not just the token: leaving a stale user behind
        // lets AdminGuard admit a session the API will reject, which bounces
        // between /admin and /admin/login instead of settling on the login page.
        clearToken();
        if (active) setUser(null);
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { user: u, token } = await authApi.login(email, password);
    setToken(token);
    setUser(u);
    return u;
  }, []);

  /**
   * Adopt a session from an endpoint that already returned a user + token, so
   * the caller is signed in without a second round-trip. Used by the supporter
   * account-claim flow, which creates the account and issues the token in one
   * request.
   */
  const adopt = useCallback((u: User, token: string) => {
    setToken(token);
    setUser(u);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network errors on logout
    }
    clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, adopt, logout, isAdmin: user?.role === "admin" }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
