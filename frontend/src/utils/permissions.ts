// src/utils/permissions.ts

/**
 * @file permissions.ts
 * @description Centralização de Papéis Canônicos, Matriz de Permissões (RBAC)
 * e Camada de Tradução entre Backend (Flask) e Frontend (React).
 *
 * Convenções:
 * - Identificadores internos (roles, permissões) em inglês.
 * - Rótulos de interface em português.
 * - A permissão `view_own_appointments` é concedida a todos os perfis,
 *   porque representa o acesso à própria conta e às próprias informações.
 *   Ela cobre telas de autoatendimento (Minha Conta) e institucionais
 *   (Sobre o projeto) que não têm restrição de papel.
 */

// ============================================================================
// 1. TIPOS E MODELOS CANÔNICOS
// ============================================================================

export type UserRole =
  | 'coordinator'
  | 'nurse'
  | 'receptionist'
  | 'patient'
  | 'professional';

export interface UserSession {
  name: string;
  email?: string;
  role: UserRole;
  originalPerfil?: string;
}

/**
 * Lista declarativa de todas as permissões granulares do sistema.
 */
export type Permission =
  | '*'
  // Fila diária e agendamentos
  | 'view_queue'
  | 'create_appointment'
  | 'update_appointment_status'
  | 'cancel_appointment'
  // Gestão de assistidas (pacientes)
  | 'view_patients'
  | 'register_patient_partial'
  | 'register_patient_full'
  | 'edit_patient_data'
  // Prontuário e atendimento clínico
  | 'manage_medical_records'
  | 'perform_triage'
  | 'issue_laudos'
  | 'view_patient_history'
  // Administração e tabelas de apoio
  | 'manage_specialties'
  | 'manage_procedures'
  | 'manage_agendas'
  | 'manage_volunteers'
  | 'view_reports'
  | 'export_data'
  // Autoatendimento e informações próprias
  | 'view_own_appointments';

// ============================================================================
// 2. MATRIZ DE PERMISSÕES POR PAPEL (RBAC)
// ============================================================================

export const rolePermissions: Record<UserRole, Permission[]> = {
  coordinator: ['*'],

  nurse: [
    'view_queue',
    'create_appointment',
    'update_appointment_status',
    'cancel_appointment',
    'view_patients',
    'register_patient_partial',
    'register_patient_full',
    'edit_patient_data',
    'manage_medical_records',
    'perform_triage',
    'issue_laudos',
    'view_patient_history',
    'manage_specialties',
    'manage_procedures',
    'manage_agendas',
    'manage_volunteers',
    'view_reports',
    'export_data',
    'view_own_appointments',
  ],

  receptionist: [
    'view_queue',
    'create_appointment',
    'update_appointment_status',
    'cancel_appointment',
    'view_patients',
    'register_patient_partial',
    'view_patient_history',
    'view_own_appointments',
  ],

  patient: [
    'view_own_appointments',
  ],

  professional: [
    'view_own_appointments',
  ],
};

// ============================================================================
// 3. APRESENTAÇÃO E RÓTULOS
// ============================================================================

export const roleLabels: Record<UserRole, string> = {
  coordinator: 'Coordenadora',
  nurse: 'Enfermeira',
  receptionist: 'Atendente',
  patient: 'Assistida',
  professional: 'Profissional',
};

// ============================================================================
// 4. MAPPERS E ADAPTADORES (INTEGRAÇÃO FLASK)
// ============================================================================

export const mapBackendPerfilToRole = (perfilBackend?: string): UserRole => {
  if (!perfilBackend) return 'receptionist';

  const normalized = perfilBackend
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Ordem importa: 'profissional' precisa ser verificado antes de
  // regras amplas que também capturam palavras parciais. Sem isso,
  // um usuário com perfil 'Profissional' acabaria classificado como
  // 'nurse', perdendo a distinção entre profissional de saúde e
  // enfermeira.
  if (
    normalized === 'profissional' ||
    normalized === 'professional' ||
    normalized.includes('profissional')
  ) {
    return 'professional';
  }

  if (
    normalized.includes('coord') ||
    normalized.includes('admin') ||
    normalized.includes('gestor')
  ) {
    return 'coordinator';
  }

  if (
    normalized.includes('enf') ||
    normalized.includes('medica') ||
    normalized.includes('medico') ||
    normalized.includes('doctor') ||
    normalized.includes('saude')
  ) {
    return 'nurse';
  }

  if (
    normalized.includes('atend') ||
    normalized.includes('recep') ||
    normalized.includes('volunt') ||
    normalized.includes('volunteer')
  ) {
    return 'receptionist';
  }

  if (
    normalized.includes('pacient') ||
    normalized.includes('assistid') ||
    normalized.includes('patient')
  ) {
    return 'patient';
  }

  // Fallback seguro de menor privilégio.
  return 'receptionist';
};

// ============================================================================
// 5. HELPER GUARDS PARA APLICAÇÃO E UI
// ============================================================================

export const canAccess = (
  userRole: UserRole | undefined,
  requiredPermission: Permission,
): boolean => {
  if (!userRole) return false;

  const permissions = rolePermissions[userRole] || [];
  if (permissions.includes('*')) return true;

  return permissions.includes(requiredPermission);
};

export const hasAnyRole = (
  userRole: UserRole | undefined,
  allowedRoles: UserRole[],
): boolean => {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
};