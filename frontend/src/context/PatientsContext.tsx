import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { UserRegistration } from '../types';
import { ApiClientError, apiService } from '../services/api';
import type { PatientPage } from '../services/api';
import { useSession } from './AuthContext';

const DEFAULT_PAGE_SIZE = 25;

interface PatientsPagination {
  page: number;
  perPage: number;
  total: number;
  pages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

interface PatientsContextValue {
  patients: UserRegistration[];
  pagination: PatientsPagination;
  isLoading: boolean;
  error: string | null;
  refreshPatients: () => Promise<void>;
  loadPatientsPage: (page: number, query?: string) => Promise<void>;
  searchPatients: (query: string, perPage?: number) => Promise<PatientPage>;
  addPatient: (patient: UserRegistration) => void;
  updatePatient: (patient: UserRegistration) => void;
  removePatient: (id: string) => void;
}

const PatientsContext = createContext<PatientsContextValue | undefined>(undefined);

function getPatientsErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (error.status === 0) return 'Não foi possível conectar ao servidor.';
    if (error.status === 401) return 'Sua sessão expirou. Faça login novamente.';
    if (error.status === 403) return 'Você não tem permissão para consultar as pacientes.';
    if (error.status === 408) return 'O servidor demorou para responder.';
    if (error.status === 429) return 'Muitas tentativas. Aguarde alguns instantes.';
    if (error.status >= 500) return 'O serviço está temporariamente indisponível.';
  }

  if (error instanceof Error && error.message) return error.message;
  return 'Não foi possível carregar a lista de pacientes.';
}

function toPagination(page: PatientPage): PatientsPagination {
  return {
    page: page.page,
    perPage: page.perPage,
    total: page.total,
    pages: page.pages,
    hasNext: page.hasNext,
    hasPrevious: page.hasPrevious,
  };
}

export const PatientsProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { currentUser } = useSession();
  const currentUserId = currentUser?.id;
  const [patients, setPatients] = useState<UserRegistration[]>([]);
  const [pagination, setPagination] = useState<PatientsPagination>({
    page: 1,
    perPage: DEFAULT_PAGE_SIZE,
    total: 0,
    pages: 0,
    hasNext: false,
    hasPrevious: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestEpoch = useRef(0);
  const requestInFlight = useRef<Promise<void> | null>(null);

  const clearPatients = useCallback(() => {
    requestEpoch.current += 1;
    requestInFlight.current = null;
    setPatients([]);
    setPagination({
      page: 1,
      perPage: DEFAULT_PAGE_SIZE,
      total: 0,
      pages: 0,
      hasNext: false,
      hasPrevious: false,
    });
    setError(null);
    setIsLoading(false);
  }, []);

  const loadPatientsPage = useCallback(async (page: number, query = '') => {
    if (!currentUserId) return;
    if (requestInFlight.current) return requestInFlight.current;

    const epoch = requestEpoch.current;
    setIsLoading(true);
    setError(null);

    const request = (async () => {
      try {
        const result = await apiService.fetchPatientsPage({
          page,
          query,
          perPage: DEFAULT_PAGE_SIZE,
        });
        if (epoch !== requestEpoch.current) return;
        setPatients(result.items);
        setPagination(toPagination(result));
      } catch (cause) {
        if (epoch !== requestEpoch.current) return;
        setError(getPatientsErrorMessage(cause));
        setPatients([]);
        if (import.meta.env.DEV) {
          console.warn('Não foi possível atualizar a lista de pacientes:', cause);
        }
      } finally {
        if (epoch === requestEpoch.current) setIsLoading(false);
      }
    })();

    requestInFlight.current = request;
    try {
      await request;
    } finally {
      if (requestInFlight.current === request) requestInFlight.current = null;
    }
  }, [currentUserId]);

  const refreshPatients = useCallback(
    () => loadPatientsPage(1),
    [loadPatientsPage],
  );

  const searchPatients = useCallback(async (query: string, perPage = DEFAULT_PAGE_SIZE): Promise<PatientPage> => {
    if (!currentUserId) {
      return {
        items: [],
        page: 1,
        perPage: DEFAULT_PAGE_SIZE,
        total: 0,
        pages: 0,
        hasNext: false,
        hasPrevious: false,
      };
    }

    setError(null);
    try {
      return await apiService.fetchPatientsPage({
        query,
        page: 1,
        perPage,
      });
    } catch (cause) {
      const message = getPatientsErrorMessage(cause);
      setError(message);
      if (import.meta.env.DEV) {
        console.warn('Não foi possível buscar pacientes:', cause);
      }
      throw cause;
    }
  }, [currentUserId]);

  useEffect(() => {
    clearPatients();
    if (currentUserId) void refreshPatients();
  }, [currentUserId, clearPatients, refreshPatients]);

  const addPatient = useCallback((patient: UserRegistration) => {
    setPatients((previous) => [patient, ...previous].slice(0, DEFAULT_PAGE_SIZE));
    setPagination((previous) => ({
      ...previous,
      total: previous.total + 1,
    }));
  }, []);

  const updatePatient = useCallback((patient: UserRegistration) => {
    setPatients((previous) => previous.map((item) => (
      item.id === patient.id ? patient : item
    )));
  }, []);

  const removePatient = useCallback((id: string) => {
    setPatients((previous) => previous.filter((item) => item.id !== id));
    setPagination((previous) => ({
      ...previous,
      total: Math.max(0, previous.total - 1),
    }));
  }, []);

  const value = useMemo<PatientsContextValue>(() => ({
    patients,
    pagination,
    isLoading,
    error,
    refreshPatients,
    loadPatientsPage,
    searchPatients,
    addPatient,
    updatePatient,
    removePatient,
  }), [
    patients,
    pagination,
    isLoading,
    error,
    refreshPatients,
    loadPatientsPage,
    searchPatients,
    addPatient,
    updatePatient,
    removePatient,
  ]);

  return (
    <PatientsContext.Provider value={value}>
      {children}
    </PatientsContext.Provider>
  );
};

export function usePatients(): PatientsContextValue {
  const context = useContext(PatientsContext);
  if (!context) {
    throw new Error('usePatients deve ser usado dentro de PatientsProvider.');
  }
  return context;
}

export default PatientsProvider;
