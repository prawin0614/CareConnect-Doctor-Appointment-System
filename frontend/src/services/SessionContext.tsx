import axios from "axios";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { tokenStorage } from "../storage/tokenStorage";
import type { AuthUser, LoginCredentials, UserRole } from "../types/auth";
import { setUnauthorizedHandler } from "../api/client";
import {
  clearStoredToken,
  getCurrentUser,
  isSupportedRole,
  login,
} from "./authService";

interface SessionValue {
  user: AuthUser | null;
  updateUser: (user: AuthUser) => void;
  isRestoring: boolean;
  restorationError: string | null;
  signIn: (credentials: LoginCredentials, expectedRole?: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
  retrySessionRestore: () => Promise<void>;
  continueToSignIn: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [restorationError, setRestorationError] = useState<string | null>(null);

  const restoreSession = useCallback(async () => {
    setIsRestoring(true);
    setRestorationError(null);
    try {
      const token = await tokenStorage.get();
      if (!token) {
        setUser(null);
        return;
      }
      const restored = await getCurrentUser();
      if (!isSupportedRole(restored.role)) {
        await clearStoredToken();
        setUser(null);
        setRestorationError(
          "This account role is not supported in this version. Please contact support.",
        );
        return;
      }
      setUser(restored);
    } catch (error) {
      setUser(null);
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        await clearStoredToken();
      } else {
        setRestorationError(
          "We could not verify your saved session. Check your connection, then retry or sign in again.",
        );
      }
    } finally {
      setIsRestoring(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    void restoreSession();
    return () => setUnauthorizedHandler(undefined);
  }, [restoreSession]);

  const signIn = useCallback(
    async (credentials: LoginCredentials, expectedRole?: UserRole) => {
      const response = await login(credentials);
      if (!isSupportedRole(response.user.role)) {
        throw new Error(
          "This account role is not supported in this version. Please contact support.",
        );
      }
      if (expectedRole && response.user.role !== expectedRole) {
        throw new Error("This sign-in path is only for administrator accounts.");
      }
      await tokenStorage.set(response.token);
      setUser(response.user);
      setRestorationError(null);
    },
    [],
  );

  const signOut = useCallback(async () => {
    await clearStoredToken();
    setUser(null);
  }, []);
  const continueToSignIn = useCallback(async () => {
    await clearStoredToken();
    setUser(null);
    setRestorationError(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      updateUser: setUser,
      isRestoring,
      restorationError,
      signIn,
      signOut,
      retrySessionRestore: restoreSession,
      continueToSignIn,
    }),
    [user, isRestoring, restorationError, signIn, signOut, restoreSession, continueToSignIn],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider.");
  }
  return context;
}
