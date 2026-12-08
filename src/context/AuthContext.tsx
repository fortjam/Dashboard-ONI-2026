import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export interface OperatorUser {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: 'admin' | 'operator' | string;
  isActive?: boolean;
}

export interface AuthBootstrapStatus {
  needsInitialAdmin: boolean;
  hasEnvAdmin: boolean;
}

interface ResetAdminResult {
  ok: boolean;
  needsInitialAdmin: boolean;
  hasEnvAdmin: boolean;
  error?: string;
}

interface AuthContextValue {
  user: OperatorUser | null;
  idToken: string | null;
  loading: boolean;
  authError: string | null;
  bootstrapStatus: AuthBootstrapStatus | null;
  refreshBootstrapStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  bootstrapAdmin: (email: string, password: string, name?: string) => Promise<boolean>;
  resetAdminAccount: () => Promise<ResetAdminResult>;
  logout: () => Promise<void>;
  getFreshToken: () => Promise<string | null>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<OperatorUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bootstrapStatus, setBootstrapStatus] =
    useState<AuthBootstrapStatus | null>(null);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      if (!res.ok) return;
      const json = (await res.json()) as AuthBootstrapStatus;
      setBootstrapStatus({
        needsInitialAdmin: Boolean(json.needsInitialAdmin),
        hasEnvAdmin: Boolean(json.hasEnvAdmin),
      });
    } catch {
      // Ignore transient network errors during status check
    }
  }, []);

  useEffect(() => {
    refreshBootstrapStatus();
  }, [refreshBootstrapStatus]);

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      setLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const json = await res.json();
        if (!res.ok) {
          setAuthError(json.error || 'Identifiants incorrects.');
          return false;
        }
        setUser(json.user ?? null);
        setIdToken(json.token ?? null);
        return true;
      } catch {
        setAuthError('Erreur réseau lors de la connexion.');
        return false;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const bootstrapAdmin = useCallback(
    async (email: string, password: string, name?: string): Promise<boolean> => {
      setAuthError(null);
      setLoading(true);
      try {
        const res = await fetch('/api/auth/bootstrap-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            name: name?.trim() ? name.trim() : undefined,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setAuthError(
            json.error || 'Impossible d\'initialiser le compte administrateur.'
          );
          await refreshBootstrapStatus();
          return false;
        }
        setUser(json.user ?? null);
        setIdToken(json.token ?? null);
        setBootstrapStatus({ needsInitialAdmin: false, hasEnvAdmin: false });
        return true;
      } catch {
        setAuthError('Erreur réseau lors de l\'initialisation.');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [refreshBootstrapStatus]
  );

  const resetAdminAccount = useCallback(async (): Promise<ResetAdminResult> => {
    if (!idToken) {
      return {
        ok: false,
        needsInitialAdmin: Boolean(bootstrapStatus?.needsInitialAdmin),
        hasEnvAdmin: Boolean(bootstrapStatus?.hasEnvAdmin),
        error: 'Session administrateur expirée.',
      };
    }

    setAuthError(null);
    try {
      const res = await fetch('/api/admin/reset-admin', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          needsInitialAdmin: Boolean(bootstrapStatus?.needsInitialAdmin),
          hasEnvAdmin: Boolean(bootstrapStatus?.hasEnvAdmin),
          error:
            json.error || 'Impossible de réinitialiser le compte administrateur.',
        };
      }

      const nextStatus = {
        needsInitialAdmin: Boolean(json.needsInitialAdmin),
        hasEnvAdmin: Boolean(json.hasEnvAdmin),
      };
      setUser(null);
      setIdToken(null);
      setBootstrapStatus(nextStatus);
      return { ok: true, ...nextStatus };
    } catch {
      return {
        ok: false,
        needsInitialAdmin: Boolean(bootstrapStatus?.needsInitialAdmin),
        hasEnvAdmin: Boolean(bootstrapStatus?.hasEnvAdmin),
        error: 'Erreur réseau lors de la réinitialisation.',
      };
    }
  }, [idToken, bootstrapStatus]);

  const logout = useCallback(async () => {
    setAuthError(null);
    if (idToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      } catch {
        // Clear in-memory session even if network call fails
      }
    }
    setUser(null);
    setIdToken(null);
    await refreshBootstrapStatus();
  }, [idToken, refreshBootstrapStatus]);

  const getFreshToken = useCallback(async (): Promise<string | null> => {
    return idToken;
  }, [idToken]);

  return (
    <AuthContext.Provider
      value={{
        user,
        idToken,
        loading,
        authError,
        bootstrapStatus,
        refreshBootstrapStatus,
        login,
        bootstrapAdmin,
        resetAdminAccount,
        logout,
        getFreshToken,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé dans AuthProvider.');
  }
  return ctx;
}
