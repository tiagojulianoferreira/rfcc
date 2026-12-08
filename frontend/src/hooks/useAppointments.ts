// src/hooks/useAppointments.ts

/**
 * @file useAppointments.ts
 * @description Hook de domínio para agendamentos globais.
 * 
 * - Estado em memória durante a sessão
 * - Invalida requisições de sessões anteriores
 * - Deduplica requisições em andamento
 * - Distingue erro de lista vazia
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Appointment } from '../types';
import {
  ApiClientError,
  apiService,
  mapBackendAgendamentoToAppointment,
} from '../services/api';
import { useSession } from '../context/AuthContext';

interface UseAppointmentsReturn {
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  completedCount: number;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  incrementCompleted: () => void;
}

function getAppointmentsErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (error.status === 401) return 'Sua sessão expirou. Faça login novamente.';
    if (error.status === 403) return 'Você não tem permissão para consultar os agendamentos.';
    if (error.status === 408) return 'O servidor demorou para responder. Tente novamente.';
    if (error.status >= 500) return 'O servidor encontrou um erro. Tente novamente em instantes.';
  }
  if (error instanceof Error) return error.message;
  return 'Não foi possível carregar os agendamentos.';
}

export function useAppointments(): UseAppointmentsReturn {
  const { currentUser } = useSession();
  const currentUserId = currentUser?.id;

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionEpoch = useRef(0);
  const requestInFlight = useRef<Promise<void> | null>(null);

  const clearState = useCallback(() => {
    sessionEpoch.current += 1;
    requestInFlight.current = null;
    setAppointments([]);
    setCompletedCount(0);
    setError(null);
    setIsLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (!currentUserId) return;
    if (requestInFlight.current) return requestInFlight.current;

    const epoch = sessionEpoch.current;
    setIsLoading(true);
    setError(null);

    const request = (async () => {
      try {
        const backendData = await apiService.fetchAgendamentos();
        if (epoch !== sessionEpoch.current) return;

        if (Array.isArray(backendData)) {
          setAppointments(backendData.map(mapBackendAgendamentoToAppointment));
        }
      } catch (cause) {
        if (epoch !== sessionEpoch.current) return;
        setError(getAppointmentsErrorMessage(cause));
        if (import.meta.env.DEV) {
          console.warn('[useAppointments] Erro ao carregar:', cause);
        }
      } finally {
        if (epoch === sessionEpoch.current) setIsLoading(false);
      }
    })();

    requestInFlight.current = request;
    try {
      await request;
    } finally {
      if (requestInFlight.current === request) requestInFlight.current = null;
    }
  }, [currentUserId]);

  useEffect(() => {
    clearState();
    if (currentUserId) void refresh();
  }, [currentUserId, clearState, refresh]);

  const incrementCompleted = useCallback(() => {
    setCompletedCount((prev) => prev + 1);
  }, []);

  return {
    appointments,
    setAppointments,
    completedCount,
    isLoading,
    error,
    refresh,
    incrementCompleted,
  };
}