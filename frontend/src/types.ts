// src/types.ts

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @file types.ts
 * @description Tipos centrais e contratos de dados da aplicação.
 * 
 * ============================================================================
 * ESTRATÉGIA DE PADRONIZAÇÃO DE STATUS
 * ============================================================================
 * 
 * O frontend utiliza status em INGLÊS para garantir consistência interna,
 * facilitar a manutenção e padronizar a lógica de UI/UX.
 * 
 * O backend (Flask) utiliza status em PORTUGUÊS para manter compatibilidade
 * com a base de dados existente e com os requisitos do domínio.
 * 
 * 🔄 Mapeamento bidirecional:
 *   - mapBackendStatusToFrontend(): backend (pt) → frontend (en)
 *   - mapFrontendStatusToBackend(): frontend (en) → backend (pt)
 * 
 * 📌 LOCALIZAÇÃO DAS FUNÇÕES DE STATUS:
 *   As funções de mapeamento, validação e utilidades foram movidas para:
 *   src/constants/appointmentStatus.ts
 * 
 * 📌 OBSERVAÇÃO PARA MELHORIA FUTURA:
 *   - Idealmente, o backend deveria adotar um padrão enum numérico ou
 *     códigos padronizados (ex: 1=pendente, 2=confirmado, etc.)
 *   - Ou utilizar strings em inglês para alinhar com padrões internacionais
 *   - Sugestão: implementar um sistema de status com valores numéricos
 *     no backend e manter um mapa de tradução centralizado
 * 
 * ============================================================================
 */

import { UserRole, mapBackendPerfilToRole } from './utils/permissions';

// ============================================================================
// 1. PERFIS DE USUÁRIO
// ============================================================================

export type RFCCPerfil = 'Coordenadora' | 'Enfermeira' | 'Atendente' | 'Profissional';

export interface RFCCUser {
  nome?: string;
  perfil?: RFCCPerfil;

  // Contrato canônico de sessão usado pelo frontend.
  id?: string;
  name?: string;
  role?: UserRole;
  status?: 'pending' | 'verified' | 'inactive';
  email?: string;
  phone?: string;
  validationMethod?: 'email' | 'whatsapp';
  verificationCode?: string;
  createdAt?: string;
  cpf?: string;
  birthDate?: string;
}

// ============================================================================
// 1.b AUTENTICAÇÃO MFA
// ============================================================================

export type MfaMethod = 'email' | 'totp';

export interface LoginSuccessResult {
  success: true;
  user: RFCCUser;
  mfaRequired?: false;
}

export interface MfaRequiredLoginResult {
  success: true;
  mfaRequired: true;
  challengeId: string;
  method: MfaMethod;
}

export interface LoginFailureResult {
  success: false;
  error: string;
}

export type MfaLoginResult =
  | LoginSuccessResult
  | MfaRequiredLoginResult
  | LoginFailureResult;

export interface MfaStatus {
  mfa_habilitado: boolean;
  metodo_preferido: MfaMethod | null;
  google_vinculado: boolean;
  codigos_recuperacao_restantes: number;
}

export interface MfaEnableResponse {
  mensagem: string;
  method: MfaMethod;
  challenge_id?: string;
  secret_base32?: string;
  otpauth_url?: string;
  qr_code_base64?: string;
}

export interface MfaConfirmResponse {
  mensagem: string;
  metodo: MfaMethod;
  codigos_recuperacao: string[];
}

export interface MfaRecoveryRegenerateResponse {
  mensagem: string;
  codigos_recuperacao: string[];
}

export interface MfaGoogleLinkResponse {
  mensagem: string;
  google_email: string;
}

// ============================================================================
// 2. USER_ROLES - RBAC
// ============================================================================

const USER_ROLES: readonly UserRole[] = [
  'coordinator',
  'nurse',
  'receptionist',
  'patient',
  'professional'
];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLES.includes(value as UserRole);
}

// ============================================================================
// 3. LEGACY_PROFILE_TO_ROLE - Mapeamento RFCCPerfil → UserRole
// ============================================================================

const LEGACY_PROFILE_TO_ROLE: Record<RFCCPerfil, UserRole> = {
  Coordenadora: 'coordinator',
  Enfermeira: 'nurse',
  Atendente: 'receptionist',
  Profissional: 'professional'
};

// ============================================================================
// 4. normalizeRFCCUser - Normalização de usuário da sessão
// ============================================================================

export function normalizeRFCCUser(value: unknown): RFCCUser | null {
  if (!value || typeof value !== 'object') return null;

  const source = value as Record<string, unknown>;
  const nome = String(source.nome ?? source.name ?? '').trim();
  if (!nome) return null;

  const perfilValue = String(source.perfil ?? '').trim();
  const perfil: RFCCPerfil =
    perfilValue === 'Coordenadora' || 
    perfilValue === 'Enfermeira' || 
    perfilValue === 'Atendente' || 
    perfilValue === 'Profissional'
      ? perfilValue
      : source.role === 'coordinator' || source.role === 'admin'
        ? 'Coordenadora'
        : source.role === 'nurse' || source.role === 'doctor'
          ? 'Enfermeira'
          : source.role === 'professional'
            ? 'Profissional'
            : 'Atendente';

  const role = isUserRole(source.role)
    ? source.role
    : mapBackendPerfilToRole(perfil);

  return {
    nome,
    perfil,
    id: source.id == null ? undefined : String(source.id),
    name: nome,
    role,
    status: source.status === 'pending' || source.status === 'verified' || source.status === 'inactive' ? source.status : undefined,
    email: typeof source.email === 'string' ? source.email : undefined,
    phone: typeof source.phone === 'string' ? source.phone : undefined,
    validationMethod: source.validationMethod === 'email' || source.validationMethod === 'whatsapp' ? source.validationMethod : undefined,
    verificationCode: typeof source.verificationCode === 'string' ? source.verificationCode : undefined,
    createdAt: typeof source.createdAt === 'string' ? source.createdAt : undefined
  };
}

// ============================================================================
// 5. APPOINTMENT - Status padronizado em INGLÊS
// ============================================================================

/**
 * Status de agendamento no frontend (padrão INGLÊS)
 * 
 * 📌 MOTIVO DA ESCOLHA:
 *   - Consistência com bibliotecas e padrões internacionais
 *   - Facilidade de manutenção e legibilidade do código
 *   - Evita ambiguidades com acentos e caracteres especiais
 *   - Melhor integração com ferramentas de internacionalização futura
 * 
 * 📌 MAPEAMENTO PARA BACKEND (PORTUGUÊS):
 *   pending    → pendente
 *   confirmed  → confirmado
 *   in_progress → em_atendimento
 *   completed  → realizado
 *   missed     → faltou
 *   cancelled  → cancelado
 * 
 * 📌 FUNÇÕES RELACIONADAS:
 *   As funções de mapeamento e utilidades estão em:
 *   src/constants/appointmentStatus.ts
 */
export type AppointmentStatus = 
  | 'pending'      // Pendente (aguardando confirmação)
  | 'confirmed'    // Confirmado (agendado e confirmado)
  | 'in_progress'  // Em Atendimento (paciente sendo atendida)
  | 'completed'    // Realizado (atendimento concluído)
  | 'missed'       // Faltou (paciente não compareceu)
  | 'cancelled';   // Cancelado (agendamento cancelado)

// ============================================================================
// 6. MODELOS DE DOMÍNIO
// ============================================================================

export interface Patient {
  id?: number;
  nome: string;
  cpf: string;
  telefone?: string;
  data_nascimento: string;
  diagnostico?: string;
  status?: string;
  data_cadastro?: string;
  sexo?: 'Feminino' | 'Masculino' | 'Outro';
  raca_cor?: 'Branca' | 'Preta' | 'Parda' | 'Amarela' | 'Indígena' | 'Não Declarada';
}

export interface Appointment {
  id: string | number;
  name?: string;
  cpf?: string;
  phone?: string;
  birthDate?: string;
  examType?: 'preventive' | 'breast_exam' | 'screening_both';
  priority?: 'routine' | 'suspected' | 'follow_up';
  preferredDate?: string;
  preferredPeriod?: 'morning' | 'afternoon';
  status: AppointmentStatus;
  scheduledDate?: string;
  scheduledTime?: string;
  date?: string;
  time?: string;
  notes?: string;
  createdAt?: string;
  specialty?: string;
  isPartial?: boolean;
  profissionalId?: number;
  profissionalNome?: string;
  profissional?: {
    id: number;
    nome: string;
  };
  specialtyId?: number;
}

// ============================================================================
// 7. PRONTUÁRIO
// ============================================================================

export interface ProntuarioItem {
  id: number;
  paciente_id: number;
  data_registro: string;
  data_atendimento: string | null;
  paciente_oncologico: boolean;
  descricao_clinica: string;
  dados_dinamicos?: Record<string, any>;
  profissional_nome: string;
  procedimentos: Array<{
    id: number;
    nome: string;
    categoria: string;
  }>;
}

export interface CadastralFormData {
  nome: string;
  cpf: string;
  telefone: string;
  cns: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  dataNascimento?: string;
  sexo?: 'Feminino' | 'Masculino' | 'Outro';
  raca_cor?: 'Branca' | 'Preta' | 'Parda' | 'Amarela' | 'Indígena' | 'Não Declarada';
}

// ============================================================================
// 8. INTERFACES EXISTENTES (MANTIDAS)
// ============================================================================

export interface RFCCAction {
  id: string;
  title: string;
  date: string;
  type: 'lecture' | 'school_visit' | 'campaign' | 'community_event';
  targetAudience: string;
  participantsCount: number;
  volunteerInCharge: string;
  description: string;
}

export interface DonationItem {
  id: string;
  name?: string;
  category: 'monetary' | 'supplies' | 'wig_donation' | 'medication' | 'hygiene' | 'food' | 'wig';
  amount?: number;
  quantity?: number;
  unit?: string;
  donorName?: string;
  date?: string;
  status?: 'received' | 'pending';
  notes?: string;
  currentStock?: number;
  neededQty?: number;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
}

export interface VolunteerShift {
  id: string;
  dayOfWeek?: string;
  volunteerName: string;
  role: 'reception' | 'nurse_triage' | 'doctor_assistance' | 'admin_support' | 'nursing' | 'admin' | 'support';
  date?: string;
  period: 'morning' | 'afternoon' | 'full_day';
  status?: 'assigned' | 'completed' | 'absent';
}

export interface IFSCMilestone {
  id: string;
  phase?: string;
  title: string;
  status: 'pending' | 'active' | 'completed' | 'planning';
  description: string;
  deliveryDate: string;
  studentTeam: string[];
}

export interface UserRegistration {
  id: string;
  cns: string;
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  birthDate: string;
  age: number;
  cpf: string;
  gender: string;
  raceColor?: string;
  isPartial?: boolean;
  registrationDate?: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  cep: string;
  number: string;
  complement: string;
  nationality: string;
  occupation: string;
  maritalStatus: string;
  education: string;
  medicalHistory: string;
  medications: string;
  menopause: 'sim' | 'nao' | string;
  lastMenstruationDate?: string;
  therapy: 'sim' | 'nao' | string;
  physiotherapy: 'sim' | 'nao' | string;
  nutritionalSupport: 'sim' | 'nao' | string;
  socialSupport?: 'sim' | 'nao' | string;
  cancerType?: string;
  treatmentStatus?: string;
  observations: string;
  createdAt: string;
  rg?: string;
  contatoEmergencia?: string;
  telefoneEmergencia?: string;
  status?: string;
}

export interface UserUpdateData {
  nome?: string;
  email?: string;
  perfil?: RFCCPerfil;
  ativo?: boolean;
  pode_login?: boolean;
  categoria_profissional?: string;
  telefone_profissional?: string;
  observacoes_profissionais?: string;
  registro_conselho?: string;
  registro_numero?: string;
  registro_uf?: string;
}

export interface UserHistory {
  id: number;
  usuario_id: number;
  acao: 'created' | 'updated' | 'activated' | 'deactivated' | 'login_changed';
  dados_anteriores?: Record<string, any>;
  dados_novos?: Record<string, any>;
  realizado_por_id: number;
  realizado_em: string;
}

// ============================================================================
// 9. CONSTANTES AUXILIARES - Status (DEPRECATED - Movido para constants/)
// ============================================================================

/**
 * @deprecated Use APPOINTMENT_STATUS_CONFIG de 'src/constants/appointmentStatus'
 * 
 * Lista de todos os status para uso em dropdowns e validações
 */
export const ALL_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'missed',
  'cancelled'
];

/**
 * @deprecated Use isValidAppointmentStatus de 'src/constants/appointmentStatus'
 * 
 * Verifica se um status é válido
 */
export const isValidAppointmentStatus = (value: unknown): value is AppointmentStatus => {
  return typeof value === 'string' && ALL_APPOINTMENT_STATUSES.includes(value as AppointmentStatus);
};

/**
 * @deprecated Use isActiveAppointmentStatus de 'src/constants/appointmentStatus'
 * 
 * Verifica se um status é "ativo" (não finalizado)
 */
export const isActiveAppointmentStatus = (status: AppointmentStatus): boolean => {
  return status === 'pending' || status === 'confirmed' || status === 'in_progress';
};

/**
 * @deprecated Use isFinalAppointmentStatus de 'src/constants/appointmentStatus'
 * 
 * Verifica se um status é "finalizado" (concluído, faltou ou cancelado)
 */
export const isFinalAppointmentStatus = (status: AppointmentStatus): boolean => {
  return status === 'completed' || status === 'missed' || status === 'cancelled';
};

// ============================================================================
// 10. NOTAS DE EVOLUÇÃO FUTURA
// ============================================================================

/**
 * 📌 PLANO DE EVOLUÇÃO PARA STATUS NO BACKEND
 * 
 * ATUAL:
 *   - Backend: strings em português ('confirmado', 'em_atendimento', etc.)
 *   - Frontend: strings em inglês ('confirmed', 'in_progress', etc.)
 *   - Mapeamento bidirecional via funções em src/constants/appointmentStatus.ts
 * 
 * PROBLEMAS ATUAIS:
 *   1. Duplicação de strings em ambos os lados
 *   2. Risco de inconsistência se um novo status for adicionado
 *   3. Dificuldade para internacionalização futura
 * 
 * SOLUÇÃO PROPOSTA (FUTURA):
 * 
 *   Backend:
 *   ```sql
 *   CREATE TABLE status_agendamento (
 *     id SERIAL PRIMARY KEY,
 *     codigo VARCHAR(20) UNIQUE NOT NULL,  -- 'confirmed', 'pending', etc.
 *     descricao_pt VARCHAR(50) NOT NULL,   -- 'Confirmado', 'Pendente', etc.
 *     descricao_en VARCHAR(50),            -- 'Confirmed', 'Pending', etc.
 *     ordem_exibicao INTEGER DEFAULT 0,
 *     ativo BOOLEAN DEFAULT TRUE
 *   );
 *   ```
 * 
 *   Frontend:
 *   ```tsx
 *   // Usar o código diretamente, sem mapeamento
 *   type AppointmentStatus = 'confirmed' | 'pending' | ...;
 *   
 *   // Buscar descrições da API quando necessário
 *   const statusLabels = await apiService.getStatusLabels();
 *   ```
 * 
 *   BENEFÍCIOS:
 *   - Status são registrados em banco, não em código
 *   - Suporte nativo a múltiplos idiomas
 *   - Flexibilidade para adicionar/remover status sem deploy
 *   - Consistência garantida entre frontend e backend
 * 
 *   🚀 PRIORIDADE: Baixa (implementar após estabilização do sistema)
 */

// ============================================================================
// 11. COMPATIBILIDADE COM CÓDIGO LEGADO
// ============================================================================

/**
 * @deprecated Use AppointmentStatus em vez deste tipo misto.
 * Mantido para compatibilidade durante a transição.
 * 
 * Será removido na versão 2.0.0
 */
export type LegacyAppointmentStatus = 
  | 'pending' 
  | 'confirmed' 
  | 'completed' 
  | 'cancelled' 
  | 'confirmado' 
  | 'em_atendimento' 
  | 'realizado' 
  | 'faltou';
