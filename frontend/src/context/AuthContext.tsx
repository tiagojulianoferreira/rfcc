import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  MfaLoginResult,
  MfaMethod,
  RFCCUser,
  normalizeRFCCUser,
} from '../types';
import { apiService, setApiUnauthorizedHandler } from '../services/api';

const AUTH_TOKEN_KEY = '@LigaAuth:token';
const LEGACY_AUTH_USER_KEY = '@LigaAuth:user';

export interface MfaChallengeState {
  challengeId: string;
  method: MfaMethod;
}

export interface AuthContextValue {
  currentUser: RFCCUser | null;
  isRestoring: boolean;
  mfaChallenge: MfaChallengeState | null;
  login: (email: string, senha: string) => Promise<MfaLoginResult>;
  verifyMfaCode: (codigo: string) => Promise<RFCCUser>;
  useMfaRecoveryCode: (codigo: string) => Promise<RFCCUser>;
  cancelMfa: () => void;
  setAuthenticatedUser: (user: RFCCUser | null) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function clearBrowserSession(): void {
  if (typeof window === 'undefined') return;

  window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.localStorage.removeItem(LEGACY_AUTH_USER_KEY);
}

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<RFCCUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeState | null>(null);

  const logout = useCallback(() => {
    setCurrentUser(null);
    setMfaChallenge(null);
    clearBrowserSession();
    void apiService.logout().catch(() => undefined);
  }, []);

  const setAuthenticatedUser = useCallback((user: RFCCUser | null) => {
    const normalized = user ? normalizeRFCCUser(user) : null;
    setCurrentUser(normalized);
    if (normalized) setMfaChallenge(null);
  }, []);

  const login = useCallback(async (email: string, senha: string): Promise<MfaLoginResult> => {
    const result = await apiService.login(email, senha);
    if (!result.success) return result;

    if ('mfaRequired' in result && result.mfaRequired) {
      setCurrentUser(null);
      setMfaChallenge({
        challengeId: result.challengeId,
        method: result.method,
      });
      return result;
    }

    setMfaChallenge(null);
    if (!('user' in result)) return result;
    setCurrentUser(result.user);
    return result;
  }, []);

  const verifyMfaCode = useCallback(async (codigo: string): Promise<RFCCUser> => {
    if (!mfaChallenge) throw new Error('Nenhum desafio MFA pendente.');
    const user = await apiService.verifyMfaChallenge(mfaChallenge.challengeId, codigo);
    setAuthenticatedUser(user);
    return user;
  }, [mfaChallenge, setAuthenticatedUser]);

  const useMfaRecoveryCode = useCallback(async (codigo: string): Promise<RFCCUser> => {
    if (!mfaChallenge) throw new Error('Nenhum desafio MFA pendente.');
    const user = await apiService.useMfaRecoveryCode(mfaChallenge.challengeId, codigo);
    setAuthenticatedUser(user);
    return user;
  }, [mfaChallenge, setAuthenticatedUser]);

  const cancelMfa = useCallback(() => {
    setMfaChallenge(null);
  }, []);

  useEffect(() => {
    let active = true;

    void apiService
      .getCurrentUser()
      .then((user) => {
        if (active) setCurrentUser(user);
      })
      .catch(() => {
        if (active) {
          clearBrowserSession();
          setCurrentUser(null);
        }
      })
      .finally(() => {
        if (active) setIsRestoring(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setApiUnauthorizedHandler(logout);
    return () => setApiUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo<AuthContextValue>(() => ({
    currentUser,
    isRestoring,
    mfaChallenge,
    login,
    verifyMfaCode,
    useMfaRecoveryCode,
    cancelMfa,
    setAuthenticatedUser,
    logout,
  }), [
    currentUser,
    isRestoring,
    mfaChallenge,
    login,
    verifyMfaCode,
    useMfaRecoveryCode,
    cancelMfa,
    setAuthenticatedUser,
    logout,
  ]);

  if (isRestoring) {
    return (
      <div role="status" aria-live="polite">
        Verificando sessão...
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useSession(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useSession deve ser usado dentro de AuthProvider.');
  }
  return context;
}
