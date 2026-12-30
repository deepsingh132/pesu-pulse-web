import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ApiError, api } from "../lib/api";
import { disableChatPushSubscription } from "../lib/chatNotifications";
import { clearOfflineData, flushQueue } from "../lib/offline";
import { signInWithPasskey } from "../lib/passkeys";
import type { User } from "../lib/types";

export interface MfaChallenge {
  mfa_required: true;
  challenge: string;
  expires_in: number;
}

interface AuthValue {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<User | null>;
  login: (email: string, password: string) => Promise<User | MfaChallenge>;
  loginWithPasskey: () => Promise<User>;
  verifyMfa: (challenge: string, code: string) => Promise<User>;
  register: (input: {
    email: string;
    password: string;
    display_name: string;
    invite_code: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // Bumped whenever the signed-in identity changes so a slow `/auth/me`
  // response cannot overwrite a newer refresh or resurrect a logged-out user.
  const refreshSeq = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current;
    try {
      const me = await api.get<User>("/auth/me");
      if (seq !== refreshSeq.current) return null;
      setUser(me);
      void flushQueue();
      return me;
    } catch (err) {
      // Keep the current user on transient failures; only an invalid/expired
      // session should sign them out. Polling callers rely on this.
      if (seq === refreshSeq.current) {
        if (err instanceof ApiError && err.status === 401) setUser(null);
        setLoading(false);
      }
      return null;
    } finally {
      if (seq === refreshSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onAccessChanged = () => void refresh();
    const onStaffMfaRequired = () => void refresh();
    window.addEventListener("pesu:access-changed", onAccessChanged);
    window.addEventListener("pesu:staff-mfa-required", onStaffMfaRequired);
    return () => {
      window.removeEventListener("pesu:access-changed", onAccessChanged);
      window.removeEventListener("pesu:staff-mfa-required", onStaffMfaRequired);
    };
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.post<User | MfaChallenge>("/auth/login", {
      email,
      password,
    });
    // The normal user payload also carries `mfa_required` (false). Only the
    // challenge response has a `challenge` token, so key off that field.
    if ("challenge" in result) {
      return result;
    }
    refreshSeq.current += 1;
    setUser(result);
    void flushQueue();
    return result;
  }, []);

  const loginWithPasskey = useCallback(async () => {
    const me = await signInWithPasskey();
    refreshSeq.current += 1;
    setUser(me);
    void flushQueue();
    return me;
  }, []);

  const verifyMfa = useCallback(async (challenge: string, code: string) => {
    const me = await api.post<User>("/auth/mfa/verify", { challenge, code });
    refreshSeq.current += 1;
    setUser(me);
    void flushQueue();
    return me;
  }, []);

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      display_name: string;
      invite_code: string;
    }) => {
      const me = await api.post<User>("/auth/register", input);
      refreshSeq.current += 1;
      setUser(me);
      return me;
    },
    [],
  );

  const logout = useCallback(async () => {
    // Clear local snapshots even if the network call fails, so a shared device
    // never shows the previous student's attendance.
    refreshSeq.current += 1;
    try {
      await disableChatPushSubscription();
      await api.post("/auth/logout");
    } finally {
      await clearOfflineData();
      refreshSeq.current += 1;
      setUser(null);
    }
  }, []);

  const logoutEverywhere = useCallback(async () => {
    refreshSeq.current += 1;
    try {
      await disableChatPushSubscription();
      await api.post("/auth/logout-all");
    } finally {
      await clearOfflineData();
      refreshSeq.current += 1;
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      refresh,
      login,
      loginWithPasskey,
      verifyMfa,
      register,
      logout,
      logoutEverywhere,
    }),
    [
      user,
      loading,
      refresh,
      login,
      loginWithPasskey,
      verifyMfa,
      register,
      logout,
      logoutEverywhere,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
