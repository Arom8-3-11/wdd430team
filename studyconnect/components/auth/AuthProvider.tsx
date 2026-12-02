"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch } from "@/lib/client/api";
import type { UserDTO } from "@/lib/shared/types";

type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: UserDTO };

type AuthContextValue = {
  auth: AuthState;
  setUser: (user: UserDTO) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Knows who is signed in so the UI can adapt (header, redirects). This is a
 * convenience only: every API route checks the session again on the server.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    apiFetch<UserDTO>("/api/auth/me", { signal: controller.signal })
      .then(({ data }) => setAuth({ status: "authenticated", user: data }))
      .catch(() => {
        if (!controller.signal.aborted) setAuth({ status: "anonymous" });
      });

    return () => controller.abort();
  }, []);

  const setUser = useCallback(
    (user: UserDTO) => setAuth({ status: "authenticated", user }),
    [],
  );

  const signOut = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      setAuth({ status: "anonymous" });
      // Full page load on purpose: it discards all in-memory state of the old session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/welcome";
    }
  }, []);

  const value = useMemo(
    () => ({ auth, setUser, signOut }),
    [auth, setUser, signOut],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
