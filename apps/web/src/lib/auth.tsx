"use client";

import type { MeResponse } from "@phoenix/shared";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api } from "./api-client";

interface AuthContextValue {
  me: MeResponse | null;
  /** True until we know whether someone is signed in. */
  loading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  /** Re-reads /api/auth/me, e.g. after login or a profile change. */
  reload: () => Promise<MeResponse | null>;
  setMe: (me: MeResponse | null) => void;
  logout: (everywhere?: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const hasSessionHint = () => typeof document !== "undefined" && /(?:^|;\s*)phx_session=/.test(document.cookie);

/**
 * `initialMe` comes from the server layout. When the server could not read the
 * user (the 15-minute access cookie had expired) but a session exists, the
 * browser refreshes it and loads the user here.
 */
export function AuthProvider({ initialMe, children }: { initialMe: MeResponse | null; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [me, setMe] = useState(initialMe);
  const [loading, setLoading] = useState(!initialMe && hasSessionHint());

  const reload = useCallback(async () => {
    try {
      const next = await api<MeResponse>("/auth/me");
      setMe(next);
      return next;
    } catch {
      setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialMe || !hasSessionHint()) return;
    let active = true;
    api<MeResponse>("/auth/me")
      .then((next) => {
        if (active) setMe(next);
      })
      .catch(() => {
        if (active) setMe(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialMe]);

  const logout = useCallback(
    async (everywhere = false) => {
      await api(everywhere ? "/auth/logout-all" : "/auth/logout", { method: "POST" }).catch(() => undefined);
      queryClient.clear();
      setMe(null);
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(() => {
    const roles = me?.roles ?? [];
    const isAdmin = roles.includes("admin");
    return { me, loading, isAdmin, isStaff: isAdmin || roles.includes("librarian"), reload, setMe, logout };
  }, [me, loading, reload, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
