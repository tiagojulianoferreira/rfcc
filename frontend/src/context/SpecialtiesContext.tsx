import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ApiClientError, apiService, BackendSpecialty } from '../services/api';
import { useSession } from './AuthContext';

type SpecialtyPayload = Parameters<typeof apiService.cadastrarEspecialidade>[0];
type SpecialtyUpdate = Parameters<typeof apiService.atualizarEspecialidade>[1];

interface SpecialtiesContextValue {
  specialties: BackendSpecialty[];
  allSpecialties: BackendSpecialty[];
  isLoading: boolean;
  isLoadingAll: boolean;
  error: string | null;
  errorAll: string | null;
  refreshSpecialties: (includeInactive?: boolean) => Promise<void>;
  invalidateSpecialties: () => void;
  createSpecialty: (payload: SpecialtyPayload) => Promise<BackendSpecialty>;
  updateSpecialty: (id: number, payload: SpecialtyUpdate) => Promise<BackendSpecialty>;
}

const SpecialtiesContext = createContext<SpecialtiesContextValue | undefined>(undefined);

function getSpecialtiesErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (error.status === 401) return 'Sua sessão expirou. Faça login novamente.';
    if (error.status === 403) return 'Você não tem permissão para consultar as especialidades.';
    if (error.status === 408) return 'O servidor demorou para responder.';
  }
  if (error instanceof Error) return error.message;
  return 'Não foi possível carregar as especialidades.';
}

export const SpecialtiesProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { currentUser } = useSession();
  const currentUserId = currentUser?.id;
  const [specialties, setSpecialties] = useState<BackendSpecialty[]>([]);
  const [allSpecialties, setAllSpecialties] = useState<BackendSpecialty[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAll, setIsLoadingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorAll, setErrorAll] = useState<string | null>(null);
  const requestEpoch = useRef(0);
  const requestsInFlight = useRef(new Map<string, Promise<void>>());

  const invalidateSpecialties = useCallback(() => {
    requestEpoch.current += 1;
    requestsInFlight.current.clear();
    setSpecialties([]);
    setAllSpecialties([]);
    setError(null);
    setErrorAll(null);
    setIsLoading(false);
    setIsLoadingAll(false);
  }, []);

  const refreshSpecialties = useCallback(async (includeInactive = false) => {
    if (!currentUserId) return;

    const cacheKey = includeInactive ? 'all' : 'active';
    const existingRequest = requestsInFlight.current.get(cacheKey);
    if (existingRequest) return existingRequest;

    const epoch = requestEpoch.current;
    if (includeInactive) {
      setIsLoadingAll(true);
      setErrorAll(null);
    } else {
      setIsLoading(true);
      setError(null);
    }

    const request = (async () => {
      try {
        const result = await apiService.fetchEspecialidades(includeInactive);
        if (epoch !== requestEpoch.current) return;
        if (includeInactive) setAllSpecialties(result);
        else setSpecialties(result);
      } catch (cause) {
        if (epoch !== requestEpoch.current) return;
        const message = getSpecialtiesErrorMessage(cause);
        if (includeInactive) {
          setErrorAll(message);
          setAllSpecialties([]);
        } else {
          setError(message);
          setSpecialties([]);
        }
      } finally {
        if (epoch === requestEpoch.current) {
          if (includeInactive) setIsLoadingAll(false);
          else setIsLoading(false);
        }
      }
    })();

    requestsInFlight.current.set(cacheKey, request);
    try {
      await request;
    } finally {
      if (requestsInFlight.current.get(cacheKey) === request) {
        requestsInFlight.current.delete(cacheKey);
      }
    }
  }, [currentUserId]);

  useEffect(() => {
    invalidateSpecialties();
    if (currentUserId) void refreshSpecialties(false);
  }, [currentUserId, invalidateSpecialties, refreshSpecialties]);

  const createSpecialty = useCallback(async (payload: SpecialtyPayload) => {
    const result = await apiService.cadastrarEspecialidade(payload);
    await refreshSpecialties(true);
    await refreshSpecialties(false);
    return result;
  }, [refreshSpecialties]);

  const updateSpecialty = useCallback(async (id: number, payload: SpecialtyUpdate) => {
    const result = await apiService.atualizarEspecialidade(id, payload);
    await refreshSpecialties(true);
    await refreshSpecialties(false);
    return result;
  }, [refreshSpecialties]);

  const value = useMemo<SpecialtiesContextValue>(() => ({
    specialties,
    allSpecialties,
    isLoading,
    isLoadingAll,
    error,
    errorAll,
    refreshSpecialties,
    invalidateSpecialties,
    createSpecialty,
    updateSpecialty,
  }), [
    specialties,
    allSpecialties,
    isLoading,
    isLoadingAll,
    error,
    errorAll,
    refreshSpecialties,
    invalidateSpecialties,
    createSpecialty,
    updateSpecialty,
  ]);

  return (
    <SpecialtiesContext.Provider value={value}>
      {children}
    </SpecialtiesContext.Provider>
  );
};

export function useSpecialties(): SpecialtiesContextValue {
  const context = useContext(SpecialtiesContext);
  if (!context) {
    throw new Error('useSpecialties deve ser usado dentro de SpecialtiesProvider.');
  }
  return context;
}

export default SpecialtiesProvider;
