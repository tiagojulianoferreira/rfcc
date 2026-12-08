// src/constants/appointmentStatus.ts

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @file appointmentStatus.ts
 * @description Configurações, mapeamentos e utilitários para status de agendamentos.
 * 
 * ============================================================================
 * RELAÇÃO COM TYPES.TS
 * ============================================================================
 * 
 * Este arquivo contém a lógica e configurações para os status definidos em
 * types.ts. A separação é:
 * 
 *   types.ts → Define os tipos (AppointmentStatus)
 *   appointmentStatus.ts → Configurações, mapeamentos e utilitários
 * 
 * ============================================================================
 */

import { AppointmentStatus } from '../types';

// ============================================================================
// 1. CONFIGURAÇÃO DOS STATUS
// ============================================================================

export interface StatusConfig {
  /** Rótulo exibido para o usuário */
  label: string;
  /** Classes CSS para o badge */
  badgeClass: string;
  /** Cor principal do status (Tailwind) */
  color: string;
  /** Nome do ícone (referência) */
  iconName: string;
  /** Valor correspondente no backend */
  backendValue: string;
  /** Ordem de exibição */
  order: number;
}

export const APPOINTMENT_STATUS_CONFIG: Record<AppointmentStatus, StatusConfig> = {
  pending: {
    label: 'Pendente',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    color: 'text-slate-600',
    iconName: 'Clock',
    backendValue: 'pendente',
    order: 1,
  },
  confirmed: {
    label: 'Confirmado',
    badgeClass: 'bg-blue-100 text-blue-700 border-blue-200',
    color: 'text-blue-600',
    iconName: 'CheckCircle',
    backendValue: 'confirmado',
    order: 2,
  },
  in_progress: {
    label: 'Em Atendimento',
    badgeClass: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    color: 'text-yellow-600',
    iconName: 'Play',
    backendValue: 'em_atendimento',
    order: 3,
  },
  completed: {
    label: 'Realizado',
    badgeClass: 'bg-green-100 text-green-700 border-green-200',
    color: 'text-green-600',
    iconName: 'Check',
    backendValue: 'realizado',
    order: 4,
  },
  missed: {
    label: 'Faltou',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
    color: 'text-rose-600',
    iconName: 'XCircle',
    backendValue: 'faltou',
    order: 5,
  },
  cancelled: {
    label: 'Cancelado',
    badgeClass: 'bg-gray-100 text-gray-700 border-gray-200',
    color: 'text-gray-600',
    iconName: 'Ban',
    backendValue: 'cancelado',
    order: 6,
  },
} as const;

// ============================================================================
// 2. MAPEAMENTO BACKEND ↔ FRONTEND
// ============================================================================

/**
 * Mapeamento: Backend (Português) → Frontend (Inglês)
 * 
 * @param backendStatus - Status vindo do backend (ex: 'confirmado')
 * @returns Status padronizado do frontend (ex: 'confirmed')
 */
export const mapBackendStatusToFrontend = (backendStatus: string): AppointmentStatus => {
  const statusMap: Record<string, AppointmentStatus> = {
    // Status oficial do backend (português)
    'confirmado': 'confirmed',
    'pendente': 'pending',
    'em_atendimento': 'in_progress',
    'realizado': 'completed',
    'faltou': 'missed',
    'cancelado': 'cancelled',
    
    // Fallback para possíveis variações
    'pending': 'pending',
    'confirmed': 'confirmed',
    'in_progress': 'in_progress',
    'completed': 'completed',
    'missed': 'missed',
    'cancelled': 'cancelled',
  };
  
  const mapped = statusMap[backendStatus];
  if (!mapped) {
    if (import.meta.env.DEV) {
      console.warn(`[appointmentStatus] Status desconhecido do backend: "${backendStatus}", usando fallback "pending"`);
    }
    return 'pending';
  }
  return mapped;
};

/**
 * Mapeamento: Frontend (Inglês) → Backend (Português)
 * 
 * @param frontendStatus - Status padronizado do frontend (ex: 'confirmed')
 * @returns Status correspondente no backend (ex: 'confirmado')
 */
export const mapFrontendStatusToBackend = (frontendStatus: AppointmentStatus): string => {
  return APPOINTMENT_STATUS_CONFIG[frontendStatus]?.backendValue || 'pendente';
};

// ============================================================================
// 3. FUNÇÕES DE ACESSO
// ============================================================================

export const getStatusConfig = (status: AppointmentStatus): StatusConfig => {
  return APPOINTMENT_STATUS_CONFIG[status];
};

export const getStatusLabel = (status: AppointmentStatus): string => {
  return APPOINTMENT_STATUS_CONFIG[status]?.label || 'Desconhecido';
};

export const getStatusBadgeClass = (status: AppointmentStatus): string => {
  return APPOINTMENT_STATUS_CONFIG[status]?.badgeClass || 'bg-gray-100 text-gray-700';
};

export const getBackendValue = (status: AppointmentStatus): string => {
  return APPOINTMENT_STATUS_CONFIG[status]?.backendValue || 'pendente';
};

// ============================================================================
// 4. LISTAS E VALIDAÇÕES
// ============================================================================

export const ALL_APPOINTMENT_STATUSES = Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[];

export const ACTIVE_STATUSES: AppointmentStatus[] = ['pending', 'confirmed', 'in_progress'];
export const FINAL_STATUSES: AppointmentStatus[] = ['completed', 'missed', 'cancelled'];
export const BOOKABLE_STATUSES: AppointmentStatus[] = ['pending', 'confirmed'];

export const isValidAppointmentStatus = (value: unknown): value is AppointmentStatus => {
  return typeof value === 'string' && value in APPOINTMENT_STATUS_CONFIG;
};

export const isActiveAppointmentStatus = (status: AppointmentStatus): boolean => {
  return ACTIVE_STATUSES.includes(status);
};

export const isFinalAppointmentStatus = (status: AppointmentStatus): boolean => {
  return FINAL_STATUSES.includes(status);
};

export const isBookableAppointmentStatus = (status: AppointmentStatus): boolean => {
  return BOOKABLE_STATUSES.includes(status);
};

// ============================================================================
// 5. FUNÇÕES DE AGRUPAMENTO
// ============================================================================

export interface StatusGroup {
  status: AppointmentStatus;
  config: StatusConfig;
}

export const getStatusGroups = (): {
  active: StatusGroup[];
  final: StatusGroup[];
} => {
  return {
    active: ACTIVE_STATUSES.map(status => ({
      status,
      config: APPOINTMENT_STATUS_CONFIG[status],
    })),
    final: FINAL_STATUSES.map(status => ({
      status,
      config: APPOINTMENT_STATUS_CONFIG[status],
    })),
  };
};

export interface StatusOption {
  value: AppointmentStatus | 'all';
  label: string;
  order?: number;
}

export const getStatusOptions = (includeAll: boolean = true): StatusOption[] => {
  const options = ALL_APPOINTMENT_STATUSES.map(status => ({
    value: status,
    label: APPOINTMENT_STATUS_CONFIG[status].label,
    order: APPOINTMENT_STATUS_CONFIG[status].order,
  }));

  options.sort((a, b) => (a.order || 0) - (b.order || 0));

  if (includeAll) {
    return [
      { value: 'all', label: 'Todos os status' },
      ...options,
    ];
  }

  return options;
};

// ============================================================================
// 6. CONSTANTES ADICIONAIS
// ============================================================================

export const STATUS_COLORS: Record<AppointmentStatus, string> = {
  pending: 'slate',
  confirmed: 'blue',
  in_progress: 'yellow',
  completed: 'green',
  missed: 'rose',
  cancelled: 'gray',
};

export const STATUS_ICON_NAMES: Record<AppointmentStatus, string> = {
  pending: 'Clock',
  confirmed: 'CheckCircle',
  in_progress: 'Play',
  completed: 'Check',
  missed: 'XCircle',
  cancelled: 'Ban',
};

export const STATUS_HEX_COLORS: Record<AppointmentStatus, string> = {
  pending: '#64748B',
  confirmed: '#3B82F6',
  in_progress: '#EAB308',
  completed: '#22C55E',
  missed: '#F43F5E',
  cancelled: '#6B7280',
};

export const STATUS_EMOJIS: Record<AppointmentStatus, string> = {
  pending: '⏳',
  confirmed: '✅',
  in_progress: '🔄',
  completed: '✔️',
  missed: '❌',
  cancelled: '🚫',
};