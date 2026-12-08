// src/services/api.ts

/**
 * @file api.ts
 * @description Cliente de API e Gateway de Integração (React + Flask RESTful).
 * 
 * Este arquivo centraliza todas as comunicações HTTP da aplicação:
 * 1. Autenticação por cookie HttpOnly e proteção CSRF.
 * 2. Leitura defensiva de respostas (evita quebras com JSON.parse ao receber HTMLs de erro 500/404).
 * 3. Mapeamento de contratos de dados (converte snake_case do banco Flask para camelCase do React).
 * 4. Tratamento resiliente de falhas de rede com retornos neutros (ex: arrays vazios em falhas de GET).
 */

import {
  Appointment,
  RFCCUser,
  UserRegistration,
  normalizeRFCCUser,
  MfaLoginResult,
  MfaMethod,
  MfaStatus,
  MfaEnableResponse,
  MfaConfirmResponse,
  MfaRecoveryRegenerateResponse,
  MfaGoogleLinkResponse,
  UserUpdateData,
  UserHistory
} from '../types';
import { UserRole } from '../utils/permissions';

// ============================================================================
// TRANSPORTE HTTP
// ============================================================================

import {
  buildUrl,
  requestRaw,
  setUnauthorizedHandler,
} from './httpClient';
import {
  ApiError,
  getApiErrorCode,
  getApiErrorMessage,
  getApiRequestId,
} from './httpTypes';

const DEFAULT_TIMEOUT_MS = 15_000;

// Compatibilidade de nome para os consumidores existentes do api.ts.
// Reexporta ApiError com o nome original, para que serviços satélites
// (mfaService, accountService) possam importar de './api' sem precisar
// conhecer o módulo httpTypes. Mantém também o alias ApiClientError
// para compatibilidade com consumidores existentes.
export { ApiError, ApiError as ApiClientError } from './httpTypes';

export function setApiUnauthorizedHandler(handler: (() => void) | null): void {
  setUnauthorizedHandler(handler);
}

function getApiUrl(path: string): string {
  return buildUrl(path);
}

/**
 * Compatibilidade para os endpoints existentes.
 * Headers de sessão, CSRF, request-id e Content-Type são aplicados pelo
 * httpClient; este helper não deve transportar tokens ou dados sensíveis.
 */
function getHeaders(_isPrivate = true): HeadersInit {
  return {
    Accept: 'application/json',
  };
}

/**
 * Adaptador temporário para preservar as assinaturas dos endpoints existentes.
 * Toda política de timeout, cookies, CSRF, X-Request-ID, credentials e 401
 * pertence ao httpClient.
 */
async function fetchWithPolicy(
  url: string,
  options: RequestInit = {},
  _isPrivate = true,
  timeoutMs = 15_000,
  handleUnauthorized = true,
): Promise<Response> {
  return requestRaw(url, {
    ...options,
    timeoutMs,
    skipUnauthorizedHandler: !_isPrivate || !handleUnauthorized,
  });
}

async function readResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  if (response.headers.get('content-type')?.includes('application/json')) {
    return response.json().catch(() => undefined);
  }
  await response.text().catch(() => undefined);
  return undefined;
}

// Adaptador de contrato: interpreta o corpo conforme o DTO solicitado por endpoint.
const safeJsonResponse = async <T = Record<string, any>>(
  response: Response,
): Promise<T | null> => {
  const body = await readResponseBody(response);
  if (!response.ok) {
    throw new ApiError(getApiErrorMessage(body, `Erro HTTP ${response.status}.`), {
      status: response.status,
      code: getApiErrorCode(body),
      requestId: response.headers.get('X-Request-ID') ?? getApiRequestId(body),
      details:
        body && typeof body === 'object' && 'error' in body
          ? (body as { error?: { details?: unknown } }).error?.details
          : undefined,
    });
  }
  return (body ?? null) as T | null;
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function isMfaMethod(value: unknown): value is MfaMethod {
  return value === 'email' || value === 'totp';
}

// ============================================================================
// INTERFACES E MODELOS DE DADOS (CONTRATOS DE API)
// ============================================================================

export interface BackendUser {
  id: string | number;
  nome: string;
  email: string;
  perfil: 'Coordenadora' | 'Enfermeira' | 'Atendente' | 'Profissional';
  ativo: boolean;
  pode_login: boolean;
  profissional?: {
    id: number;
    categoria: {
      id: number;
      codigo: string;
      nome: string;
      exige_registro: boolean;
    } | null;
    telefone: string | null;
    observacoes: string | null;
    registros: Array<{
      id: number;
      conselho: string;
      numero: string;
      uf: string;
      situacao: string;
      principal: boolean;
    }>;
  };
}

export interface BackendPatient {
  id?: number;
  nome: string;
  cpf: string;
  telefone: string;
  data_nascimento: string | null;
  diagnostico?: string;
  status?: string;
  data_cadastro?: string;
  rg?: string;
  cns?: string;
  estado_civil?: string;
  profissao?: string;
  rua?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  email?: string;
  complement?: string;
  contato_emergencia?: string;
  telefone_emergencia?: string;
  cadastro_parcial?: boolean;
  // ===== NOVOS CAMPOS =====
  sexo?: 'Feminino' | 'Masculino' | 'Outro';
  raca_cor?: 'Branca' | 'Preta' | 'Parda' | 'Amarela' | 'Indígena' | 'Não Declarada';
}

export interface PatientPage {
  items: UserRegistration[];
  page: number;
  perPage: number;
  total: number;
  pages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface BackendSpecialistSummary {
  id: number;
  nome: string;
  perfil?: string | null;
}

export interface BackendSpecialty {
  id: number;
  nome: string;
  area_atuacao: string;
  descricao_preparo?: string;
  recorrente: boolean;
  intervalo_meses?: number | null;
  ativo?: boolean;
  ordem_exibicao?: number;
  especialistas?: BackendSpecialistSummary[];
}

export type BackendAgendaRuleType = 'recorrente' | 'data_especifica' | 'bloqueio';

export interface BackendProfessional {
  id: number;
  nome: string;
  perfil: 'Coordenadora' | 'Enfermeira' | 'Atendente' | string;
  ativo: boolean;
  especialidades: Array<{
    id: number;
    nome: string;
  }>;
}

export interface BackendAgendaRule {
  id: number;
  especialidade_id: number | null;
  especialidade: BackendSpecialty | null;
  profissional_id: number;
  profissional: {
    id: number;
    nome: string;
    perfil: string | null;
  } | null;
  tipo: BackendAgendaRuleType;
  dia_semana: number | null;
  data_especifica: string | null;
  hora_inicio: string;
  hora_fim: string;
  duracao_minutos: number;
  intervalo_minutos: number;
  limite_vagas: number;
  vigencia_inicio: string | null;
  vigencia_fim: string | null;
  local_atendimento: string | null;
  observacoes: string | null;
  ativo: boolean;
  criado_por_id: number | null;
  criado_em: string | null;
  atualizado_em: string | null;
}

export interface AgendaRuleFilters {
  especialidade_id?: number;
  profissional_id?: number;
  tipo?: BackendAgendaRuleType;
  ativo?: boolean;
}

export interface CreateAgendaRulePayload {
  especialidade_id: number | null;
  profissional_id: number;
  tipo: BackendAgendaRuleType;
  dia_semana?: number | null;
  data_especifica?: string | null;
  hora_inicio: string;
  hora_fim: string;
  duracao_minutos: number;
  intervalo_minutos: number;
  limite_vagas: number;
  vigencia_inicio?: string | null;
  vigencia_fim?: string | null;
  local_atendimento?: string | null;
  observacoes?: string | null;
  ativo?: boolean;
}

export interface BackendAvailableSlot {
  id: string;
  regra_id: number;
  data: string;
  horario: string;
  especialidade: {
    id: number;
    nome: string;
  };
  profissional: {
    id: number;
    nome: string;
  };
  local_atendimento: string | null;
  vagas_disponiveis: number;
  ocupado: boolean;
}

export interface AvailableSlotQuery {
  especialidade_id: number;
  inicio: string;
  fim: string;
  profissional_id?: number;
}

export interface AgendaMutationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface BackendProcedimento {
  id: number;
  nome: string;
  categoria: string;
  ativo?: boolean;
  ordem_exibicao?: number;
}

export interface CampoSchema {
  id: string;
  label: string;
  tipo: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox' | 'radio' | 'multiselect';
  obrigatorio?: boolean;
  opcoes?: string[];
  placeholder?: string;
}

export interface BackendTemplateProntuario {
  id: number;
  titulo: string;
  categoria: string;
  descricao?: string;
  campos_schema: CampoSchema[];
}

export interface BackendProntuarioItem {
  id: number;
  data_registro: string;
  descricao_clinica: string;
  dados_dinamicos?: Record<string, any>;
  profissional_nome?: string;
  professional_nome?: string;
  procedimentos?: BackendProcedimento[];
  // ===== NOVOS CAMPOS =====
  data_atendimento?: string | null;
  paciente_oncologico?: boolean;
}

export interface BackendProntuarioResponse {
  paciente: string;
  cpf: string;
  historico_clinico: BackendProntuarioItem[];
}

export interface BackendPreventivo {
  id: number;
  data_registro: string;
  epitelio_representado?: string;
  microbiologia?: string;
  resultado?: string;
  conduta?: string;
  profissional_nome: string;
}

export interface BackendAgendamento {
  id: number;
  data: string;
  horario: string;
  status: string;
  profissional_id?: number;
  paciente: {
    id: number;
    nome: string;
    cpf: string;
    telefone: string;
    cadastro_parcial: boolean;
  };
  especialidade: {
    id: number;
    nome: string;
    area_atuacao: string;
  };
}

const APPOINTMENT_STATUS_MAP: Record<string, Appointment['status']> = {
  // Frontend (inglês) → Frontend (inglês)
  pending: 'pending',
  confirmed: 'confirmed',
  completed: 'completed',
  in_progress: 'in_progress',
  cancelled: 'cancelled',
  missed: 'missed',
  
  // Backend (português) → Frontend (inglês)
  pendente: 'pending',
  confirmado: 'confirmed',
  realizado: 'completed',
  em_atendimento: 'in_progress',
  cancelado: 'cancelled',
  faltou: 'missed',
};

export function mapBackendAgendamentoToAppointment(item: BackendAgendamento): Appointment {
  return {
    id: item.id,
    name: item.paciente.nome,
    cpf: item.paciente.cpf,
    phone: item.paciente.telefone,
    specialty: item.especialidade.nome,
    date: item.data,
    time: item.horario,
    scheduledDate: item.data,
    scheduledTime: item.horario,
    status: APPOINTMENT_STATUS_MAP[item.status] ?? 'pending',
    isPartial: item.paciente.cadastro_parcial,
    profissionalId: item.profissional_id
  };
}

export interface PacienteAgendamentoResponse {
  id: number;
  data: string;
  horario: string;
  status: string;
  especialidade: {
    id: number;
    nome: string;
    area_atuacao: string;
  } | null;
}

export interface SinteseMeses {
  jan: number; fev: number; mar: number; abr: number;
  mai: number; jun: number; jul: number; ago: number;
  set: number; out: number; nov: number; dez: number;
}

export interface SinteseProcedimentoItem {
  procedimento_id: number;
  procedimento_nome: string;
  ordem_exibicao: number;
  meses: SinteseMeses;
  total_procedimento: number;
}

export interface BackendSinteseRelatorioResponse {
  ano: number;
  totais_mensais: SinteseMeses;
  total_geral_ano: number;
  dados: SinteseProcedimentoItem[];
}

// ============================================================================
// SERVIÇO PRINCIPAL DA API (apiService)
// ============================================================================

export const apiService = {
  
  // === 1. AUTENTICAÇÃO E LOGIN ===
  async login(email: string, senha: string): Promise<MfaLoginResult> {
    try {
      const response = await fetchWithPolicy(getApiUrl('/auth/login'), {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), senha }),
      }, false);
      const data = await safeJsonResponse<{
        usuario?: {
          id: string | number;
          nome: string;
          email: string;
          perfil: 'Coordenadora' | 'Enfermeira' | 'Atendente' | 'Profissional';
          ativo: boolean;
          pode_login: boolean;
        };
        mfa_required?: unknown;
        challenge_id?: unknown;
        method?: unknown;
      }>(response);

      if (data?.mfa_required === true) {
        if (typeof data.challenge_id !== 'string' || !data.challenge_id.trim()) {
          return { success: false, error: 'Resposta de MFA sem challenge_id válido.' };
        }
        if (!isMfaMethod(data.method)) {
          return { success: false, error: 'Resposta de MFA com método inválido.' };
        }
        return {
          success: true,
          mfaRequired: true,
          challengeId: data.challenge_id,
          method: data.method,
        };
      }

      const usuario = data?.usuario;
      if (!usuario) return { success: false, error: 'Resposta de autenticação sem usuário válido.' };

      const role: UserRole = usuario.perfil === 'Coordenadora' ? 'coordinator'
        : usuario.perfil === 'Enfermeira' ? 'nurse'
        : usuario.perfil === 'Profissional' ? 'professional' : 'receptionist';
      const user = normalizeRFCCUser({
        id: usuario.id, nome: usuario.nome, name: usuario.nome,
        email: usuario.email, perfil: usuario.perfil, role,
      });
      if (!user) return { success: false, error: 'Resposta de autenticação sem usuário válido.' };

      return { success: true, user };
    } catch (error) {
      return { success: false, error: getErrorMessage(error, 'Conexão recusada ou erro no servidor.') };
    }
  },

  async verifyMfaChallenge(challengeId: string, codigo: string): Promise<RFCCUser> {
    const normalizedChallengeId = challengeId.trim();
    if (!normalizedChallengeId) throw new ApiError('Desafio MFA inválido.', { status: 400, code: 'INVALID_MFA_CHALLENGE' });

    const response = await fetchWithPolicy(
      getApiUrl(`/mfa/challenges/${encodeURIComponent(normalizedChallengeId)}/verify`),
      { method: 'POST', body: JSON.stringify({ codigo: codigo.trim() }) },
      false,
    );
    const data = await safeJsonResponse<{ usuario?: unknown }>(response);
    const user = normalizeRFCCUser(data?.usuario);
    if (!user) {
      throw new ApiError('Resposta de verificação MFA sem usuário válido.', {
        status: 502,
        code: 'INVALID_MFA_VERIFY_RESPONSE',
      });
    }
    return user;
  },

  async useMfaRecoveryCode(challengeId: string, codigo: string): Promise<RFCCUser> {
    const normalizedChallengeId = challengeId.trim();
    if (!normalizedChallengeId) throw new ApiError('Desafio MFA inválido.', { status: 400, code: 'INVALID_MFA_CHALLENGE' });

    const response = await fetchWithPolicy(
      getApiUrl('/mfa/recovery/use'),
      {
        method: 'POST',
        body: JSON.stringify({ challenge_id: normalizedChallengeId, codigo: codigo.trim() }),
      },
      false,
    );
    const data = await safeJsonResponse<{ usuario?: unknown }>(response);
    const user = normalizeRFCCUser(data?.usuario);
    if (!user) {
      throw new ApiError('Resposta de recuperação MFA sem usuário válido.', {
        status: 502,
        code: 'INVALID_MFA_RECOVERY_RESPONSE',
      });
    }
    return user;
  },

  async getCurrentUser(): Promise<RFCCUser> {
    const response = await fetchWithPolicy(getApiUrl('/auth/me'), {
      method: 'GET',
    });
    const data = await safeJsonResponse<{
      usuario?: {
        id: string | number;
        nome: string;
        email: string;
        perfil: 'Coordenadora' | 'Enfermeira' | 'Atendente' | 'Profissional';
        ativo: boolean;
        pode_login: boolean;
      };
    }>(response);

    const usuario = data?.usuario;
    if (!usuario) {
      throw new ApiError('Resposta de sessão sem usuário válido.', {
        status: 502,
        code: 'INVALID_SESSION_RESPONSE',
      });
    }

    const role: UserRole = usuario.perfil === 'Coordenadora' ? 'coordinator'
      : usuario.perfil === 'Enfermeira' ? 'nurse'
      : usuario.perfil === 'Profissional' ? 'professional' : 'receptionist';
    const user = normalizeRFCCUser({
      id: usuario.id,
      nome: usuario.nome,
      name: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil,
      role,
    });

    if (!user) {
      throw new ApiError('Resposta de sessão sem usuário válido.', {
        status: 502,
        code: 'INVALID_SESSION_USER',
      });
    }

    return user;
  },

  async logout(): Promise<void> {
    try {
      const response = await fetchWithPolicy(getApiUrl('/auth/logout'), {
        method: 'POST',
      }, true, DEFAULT_TIMEOUT_MS, false);
      await safeJsonResponse(response);
    } finally {
    }
  },

  // === 1.b MFA (AUTENTICAÇÃO EM DUAS ETAPAS) ===
  async getMfaStatus(): Promise<MfaStatus> {
    const response = await fetchWithPolicy(getApiUrl('/mfa/status'), {
      method: 'GET',
    });
    const data = await safeJsonResponse<MfaStatus>(response);
    if (!data) {
      throw new ApiError('Resposta de status de MFA vazia.', {
        status: 502,
        code: 'INVALID_MFA_STATUS',
      });
    }
    return data;
  },

  async enableMfa(method: MfaMethod): Promise<MfaEnableResponse> {
    const response = await fetchWithPolicy(getApiUrl('/mfa/enable'), {
      method: 'POST',
      body: JSON.stringify({ method }),
    });
    const data = await safeJsonResponse<MfaEnableResponse>(response);
    if (!data || !('method' in data)) {
      throw new ApiError('Resposta de habilitação de MFA vazia.', {
        status: 502,
        code: 'INVALID_MFA_ENABLE',
      });
    }
    return data;
  },

  async confirmMfa(codigo: string): Promise<MfaConfirmResponse> {
    const response = await fetchWithPolicy(getApiUrl('/mfa/confirm'), {
      method: 'POST',
      body: JSON.stringify({ codigo }),
    });
    const data = await safeJsonResponse<MfaConfirmResponse>(response);
    if (!data || !Array.isArray(data.codigos_recuperacao)) {
      throw new ApiError('Resposta de confirmação de MFA inválida.', {
        status: 502,
        code: 'INVALID_MFA_CONFIRM',
      });
    }
    return data;
  },

  async disableMfa(senha: string, codigo: string): Promise<void> {
    const response = await fetchWithPolicy(getApiUrl('/mfa/disable'), {
      method: 'POST',
      body: JSON.stringify({ senha, codigo }),
    });
    await safeJsonResponse(response);
  },

  async regenerateRecoveryCodes(
    senha: string,
  ): Promise<MfaRecoveryRegenerateResponse> {
    const response = await fetchWithPolicy(
      getApiUrl('/mfa/recovery/regenerate'),
      {
        method: 'POST',
        body: JSON.stringify({ senha }),
      },
    );
    const data = await safeJsonResponse<MfaRecoveryRegenerateResponse>(response);
    if (!data || !Array.isArray(data.codigos_recuperacao)) {
      throw new ApiError('Resposta de regeneração de códigos inválida.', {
        status: 502,
        code: 'INVALID_MFA_RECOVERY_REGENERATE',
      });
    }
    return data;
  },

  async linkGoogle(idToken: string): Promise<MfaGoogleLinkResponse> {
    const response = await fetchWithPolicy(getApiUrl('/mfa/google/link'), {
      method: 'POST',
      body: JSON.stringify({ id_token: idToken }),
    });
    const data = await safeJsonResponse<MfaGoogleLinkResponse>(response);
    if (!data || typeof data.google_email !== 'string') {
      throw new ApiError('Resposta de vínculo Google inválida.', {
        status: 502,
        code: 'INVALID_MFA_GOOGLE_LINK',
      });
    }
    return data;
  },

  async unlinkGoogle(senha: string): Promise<void> {
    const response = await fetchWithPolicy(getApiUrl('/mfa/google/link'), {
      method: 'DELETE',
      body: JSON.stringify({ senha }),
    });
    await safeJsonResponse(response);
  },

  // === 1.c CONTA (AUTOSSERVIÇO) ===
  async getAccountProfile(): Promise<RFCCUser> {
    const response = await fetchWithPolicy(getApiUrl('/account/profile'), {
      method: 'GET',
    });
    const data = await safeJsonResponse<{ usuario?: unknown }>(response);
    const user = normalizeRFCCUser(data?.usuario);
    if (!user) {
      throw new ApiError('Resposta de perfil sem usuário válido.', {
        status: 502,
        code: 'INVALID_ACCOUNT_PROFILE',
      });
    }
    return user;
  },

  async updateAccountProfile(nome: string): Promise<RFCCUser> {
    const response = await fetchWithPolicy(getApiUrl('/account/profile'), {
      method: 'PATCH',
      body: JSON.stringify({ nome }),
    });
    const data = await safeJsonResponse<{ usuario?: unknown }>(response);
    const user = normalizeRFCCUser(data?.usuario);
    if (!user) {
      throw new ApiError('Resposta de perfil sem usuário válido.', {
        status: 502,
        code: 'INVALID_ACCOUNT_PROFILE_UPDATE',
      });
    }
    return user;
  },

  async changeAccountPassword(
    senhaAtual: string,
    novaSenha: string,
  ): Promise<void> {
    const response = await fetchWithPolicy(getApiUrl('/account/password'), {
      method: 'POST',
      body: JSON.stringify({
        senha_atual: senhaAtual,
        nova_senha: novaSenha,
      }),
    });
    await safeJsonResponse(response);
  },

  async requestEmailChange(
    novoEmail: string,
    senha: string,
  ): Promise<{ change_id: string }> {
    const response = await fetchWithPolicy(
      getApiUrl('/account/email/change-request'),
      {
        method: 'POST',
        body: JSON.stringify({ novo_email: novoEmail, senha }),
      },
    );
    const data = await safeJsonResponse<{ change_id?: string }>(response);
    if (!data?.change_id) {
      throw new ApiError('Resposta de troca de e-mail inválida.', {
        status: 502,
        code: 'INVALID_EMAIL_CHANGE_REQUEST',
      });
    }
    return { change_id: data.change_id };
  },

  async confirmEmailChange(
    changeId: string,
    codigoAtual: string,
    codigoNovo: string,
  ): Promise<RFCCUser> {
    const response = await fetchWithPolicy(
      getApiUrl('/account/email/confirm'),
      {
        method: 'POST',
        body: JSON.stringify({
          change_id: changeId,
          codigo_atual: codigoAtual,
          codigo_novo: codigoNovo,
        }),
      },
    );
    const data = await safeJsonResponse<{ usuario?: unknown }>(response);
    const user = normalizeRFCCUser(data?.usuario);
    if (!user) {
      throw new ApiError('Resposta de troca de e-mail sem usuário válido.', {
        status: 502,
        code: 'INVALID_EMAIL_CHANGE_CONFIRM',
      });
    }
    return user;
  },

  // === 2. GESTÃO DE USUÁRIOS INTERNOS ===
  async fetchVolunteers(): Promise<BackendUser[]> {
    try {
      const url = getApiUrl('/auth/usuarios');
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const data = await safeJsonResponse<BackendUser[]>(response);
      return data || [];
    } catch (err) {
      console.warn('[API] Erro ao carregar usuários internos:', err);
      return [];
    }
  },

  async createVolunteer(
    user: Omit<BackendUser, 'id'> & { 
      senha?: string;
      categoria_profissional?: string;
      telefone_profissional?: string;
      observacoes_profissionais?: string;
      registro_conselho?: string;
      registro_numero?: string;
      registro_uf?: string;
    }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const url = getApiUrl('/auth/registrar');
      const payload: any = {
        nome: user.nome,
        email: user.email,
        perfil: user.perfil,
        senha: user.senha,
        ativo: user.ativo ?? true,
        pode_login: user.pode_login ?? true,
      };

      if ((user as any).especialista_ids) {
        payload.especialista_ids = (user as any).especialista_ids;
      }

      if (user.perfil === 'Profissional') {
        if (user.categoria_profissional) payload.categoria_profissional = user.categoria_profissional;
        if (user.telefone_profissional) payload.telefone_profissional = user.telefone_profissional;
        if (user.observacoes_profissionais) payload.observacoes_profissionais = user.observacoes_profissionais;
        if (user.registro_conselho && user.registro_numero) {
          payload.registro_conselho = user.registro_conselho;
          payload.registro_numero = user.registro_numero;
          payload.registro_uf = user.registro_uf || 'SC';
        }
      }

      const response = await fetchWithPolicy(url, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(payload)
      });
      
      const data = await safeJsonResponse(response);
      
      if (!response.ok) {
        return { success: false, error: data?.erro || data?.msg || 'Erro ao criar usuário.' };
      }
      
      return { success: true };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async updateVolunteer(
    id: string | number, 
    user: UserUpdateData & { senha?: string }
  ): Promise<{ success: boolean; data?: BackendUser; error?: string }> {
    try {
      const url = getApiUrl(`/auth/usuarios/${id}`);
      const response = await fetchWithPolicy(url, {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify(user)
      });
      const data = await safeJsonResponse<{ usuario?: BackendUser } & Partial<BackendUser>>(response);
      if (!response.ok) {
        return { success: false, error: 'Erro ao atualizar dados do usuário.' };
      }
      return { success: true, data: data?.usuario ?? (data as BackendUser) };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async deactivateVolunteer(id: string | number): Promise<{ success: boolean; error?: string }> {
    try {
      const url = getApiUrl(`/auth/usuarios/${id}/desativar`);
      const response = await fetchWithPolicy(url, { method: 'PATCH', headers: getHeaders(true) });
      return { success: response.ok };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async reactivateUser(id: string | number): Promise<{ success: boolean; error?: string }> {
    try {
      const url = getApiUrl(`/auth/usuarios/${id}/reativar`);
      const response = await fetchWithPolicy(url, {
        method: 'PATCH',
        headers: getHeaders(true)
      });
      const data = await safeJsonResponse(response);
      if (!response.ok) {
        return { success: false, error: data?.erro || data?.msg || 'Erro ao reativar usuário.' };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async getUserHistory(id: string | number): Promise<UserHistory[]> {
    try {
      const url = getApiUrl(`/auth/usuarios/${id}/historico`);
      const response = await fetchWithPolicy(url, {
        method: 'GET',
        headers: getHeaders(true)
      });
      if (!response.ok) return [];
      const data = await safeJsonResponse<UserHistory[]>(response);
      return data || [];
    } catch (err) {
      console.warn('[API] Erro ao carregar histórico:', err);
      return [];
    }
  },

  // === 3. GESTÃO DE PACIENTES ===
  async fetchPatients(): Promise<UserRegistration[]> {
    try {
      const url = getApiUrl('/pacientes');
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const backendPatients = await safeJsonResponse<BackendPatient[]>(response);
      if (!backendPatients) return [];
      return backendPatients.map(p => this.mapBackendToFrontend(p));
    } catch (err) {
      console.warn('[API] Erro ao buscar lista de pacientes:', err);
      return [];
    }
  },

  /**
   * Busca pacientes com filtro e paginação executados no backend.
   * Este método propaga ApiError para a camada de contexto tratar a falha.
   */
  async fetchPatientsPage({
    query = '',
    page = 1,
    perPage = 25,
  }: {
    query?: string;
    page?: number;
    perPage?: number;
  } = {}): Promise<PatientPage> {
    const safePage = Math.max(1, Math.floor(page));
    const safePerPage = Math.min(100, Math.max(1, Math.floor(perPage)));
    const params = new URLSearchParams({
      page: String(safePage),
      per_page: String(safePerPage),
    });
    const trimmedQuery = query.trim();
    const digitsOnlyQuery = trimmedQuery.replace(/\D/g, '');
    const normalizedQuery = digitsOnlyQuery.length >= 3 && digitsOnlyQuery.length === trimmedQuery.replace(/[.\-/\s]/g, '').length
      ? digitsOnlyQuery
      : trimmedQuery;
    if (normalizedQuery) params.set('q', normalizedQuery);

    const response = await fetchWithPolicy(
      getApiUrl(`/pacientes?${params.toString()}`),
      { method: 'GET', headers: getHeaders(true) },
    );
    type RawPatientsPage = {
      items?: BackendPatient[];
      page?: number;
      per_page?: number;
      total?: number;
      pages?: number;
      has_next?: boolean;
      has_previous?: boolean;
    } | BackendPatient[];

    const data = await safeJsonResponse<RawPatientsPage>(response);
    let items: BackendPatient[] = [];
    let meta = {
      page: safePage,
      perPage: safePerPage,
      total: 0,
      pages: 0,
      hasNext: false,
      hasPrevious: safePage > 1,
    };

    if (Array.isArray(data)) {
      // Compatibilidade com o formato legado: [...].
      items = data;
      meta.total = data.length;
      meta.pages = data.length > 0 ? Math.max(1, Math.ceil(data.length / safePerPage)) : 0;
    } else {
      const payload = data ?? {};
      items = Array.isArray(payload.items) ? payload.items : [];
      meta = {
        page: payload.page ?? safePage,
        perPage: payload.per_page ?? safePerPage,
        total: payload.total ?? items.length,
        pages: payload.pages ?? (items.length > 0 ? 1 : 0),
        hasNext: payload.has_next ?? false,
        hasPrevious: payload.has_previous ?? safePage > 1,
      };
    }

    return {
      items: items.map((patient) => this.mapBackendToFrontend(patient)),
      page: meta.page,
      perPage: meta.perPage,
      total: meta.total,
      pages: meta.pages,
      hasNext: meta.hasNext,
      hasPrevious: meta.hasPrevious,
    };
  },

  async getPatientById(id: string | number): Promise<UserRegistration | null> {
    try {
      const url = getApiUrl(`/pacientes/${id}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return null;
      const data = await safeJsonResponse<BackendPatient>(response);
      return data ? this.mapBackendToFrontend(data) : null;
    } catch (err) {
      console.warn(`[API] Erro ao buscar paciente ID ${id}:`, err);
      return null;
    }
  },

  async createPatient(patient: Partial<BackendPatient>): Promise<{ success: boolean; patient?: UserRegistration; error?: string }> {
    try {
      const url = getApiUrl('/pacientes');
      const cleanedCpf = patient.cpf ? patient.cpf.replace(/\D/g, '') : '';
      const payload = {
        ...patient,
        cpf: cleanedCpf,
        telefone: patient.telefone ? patient.telefone.replace(/\D/g, '') : '',
        cadastro_parcial: patient.cadastro_parcial ?? false,
        // ===== NOVOS CAMPOS =====
        sexo: patient.sexo || 'Feminino',
        raca_cor: patient.raca_cor || 'Não Declarada'
      };

      const response = await fetchWithPolicy(url, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(payload)
      });

      const data = await safeJsonResponse<BackendPatient>(response);
      if (!response.ok || !data) {
        return { success: false, error: 'Erro ao salvar paciente.' };
      }
      return { success: true, patient: this.mapBackendToFrontend(data) };
    } catch (err) {
      return { success: false, error: 'Erro de rede ao cadastrar paciente.' };
    }
  },

  async updatePatient(id: string | number, patientData: Partial<BackendPatient>): Promise<{ success: boolean; patient?: UserRegistration; error?: string }> {
    try {
      const url = getApiUrl(`/pacientes/${id}`);
      const payload = { ...patientData };
      if (payload.cpf) payload.cpf = payload.cpf.replace(/\D/g, '');
      if (payload.telefone) payload.telefone = payload.telefone.replace(/\D/g, '');

      const response = await fetchWithPolicy(url, {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify(payload)
      });

      const resData = await safeJsonResponse(response);
      if (!response.ok || !resData) {
        return { success: false, error: resData?.msg || 'Erro ao atualizar dados cadastrais.' };
      }
      const updated: BackendPatient = resData.paciente || resData;
      return { success: true, patient: this.mapBackendToFrontend(updated) };
    } catch (err) {
      return { success: false, error: 'Erro de rede ao atualizar paciente.' };
    }
  },

  // === 4. TEMPLATES & PROCEDIMENTOS / EXAMES ===
  async fetchTemplates(): Promise<BackendTemplateProntuario[]> {
    try {
      const url = getApiUrl('/pacientes/templates');
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const data = await safeJsonResponse<BackendTemplateProntuario[]>(response);
      return data || [];
    } catch (err) {
      console.warn('[API] Erro ao carregar templates de prontuário:', err);
      return [];
    }
  },

  async fetchProcedimentos(incluirInativos = false): Promise<BackendProcedimento[]> {
    try {
      const queryParam = incluirInativos ? '?incluir_inativos=true' : '';
      const url = getApiUrl(`/pacientes/procedimentos${queryParam}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const data = await safeJsonResponse<BackendProcedimento[]>(response);
      return data || [];
    } catch (err) {
      console.warn('[API] Erro ao carregar procedimentos/exames:', err);
      return [];
    }
  },

  async createProcedimento(proc: { nome: string; categoria: string; ordem_exibicao?: number }): Promise<{ success: boolean; data?: BackendProcedimento; error?: string }> {
    try {
      const url = getApiUrl('/pacientes/procedimentos');
      const response = await fetchWithPolicy(url, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(proc) });
      const data = await safeJsonResponse<BackendProcedimento>(response);
      if (!response.ok || !data) {
        return { success: false, error: 'Erro ao criar procedimento.' };
      }
      return { success: true, data };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async updateProcedimento(id: number, proc: Partial<BackendProcedimento>): Promise<{ success: boolean; data?: BackendProcedimento; error?: string }> {
    try {
      const url = getApiUrl(`/pacientes/procedimentos/${id}`);
      const response = await fetchWithPolicy(url, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(proc) });
      const data = await safeJsonResponse<BackendProcedimento>(response);
      if (!response.ok || !data) {
        return { success: false, error: 'Erro ao atualizar procedimento.' };
      }
      return { success: true, data };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async reordenarProcedimentos(ordem: Array<{ id: number; ordem_exibicao: number }>): Promise<{ success: boolean; error?: string }> {
    try {
      const url = getApiUrl('/pacientes/procedimentos/reordenar');
      const response = await fetchWithPolicy(url, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify({ ordem }) });
      const data = await safeJsonResponse(response);
      if (!response.ok) {
        return { success: false, error: data?.msg || 'Erro ao reordenar procedimentos.' };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  // === 5. PRONTUÁRIO, EVOLUÇÕES E PREVENTIVOS ===
  async saveProntuarioAndCompleteRegistration(
    patientId: string | number,
    data: {
      descricao_clinica: string;
      procedimentos_ids?: number[];
      dados_dinamicos?: Record<string, any>;
      agendamento_id?: number | null;
      data_nascimento?: string;
      telefone?: string;
      template_id?: number | null;
      // ===== NOVOS CAMPOS =====
      data_atendimento?: string;
      paciente_oncologico?: boolean;
    }
  ): Promise<{ success: boolean; msg?: string; error?: string; patient?: UserRegistration }> {
    try {
      const url = getApiUrl(`/pacientes/${patientId}/prontuario`);
      const response = await fetchWithPolicy(url, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(data)
      });
      const result = await safeJsonResponse(response);
      if (!response.ok || !result) {
        return { success: false, error: result?.msg || result?.error || 'Erro ao registrar evolução clínica.' };
      }
      return { 
        success: true, 
        msg: result.msg || 'Evolução clínica lançada no prontuário com sucesso.',
        patient: result.paciente ? this.mapBackendToFrontend(result.paciente) : undefined 
      };
    } catch (err) {
      return { success: false, error: 'Erro de rede ao conectar ao prontuário.' };
    }
  },

  async getProntuarioHistory(patientId: string | number): Promise<BackendProntuarioResponse | null> {
    try {
      const url = getApiUrl(`/pacientes/${patientId}/prontuario`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) {
        return { paciente: '', cpf: '', historico_clinico: [] };
      }
      const data = await safeJsonResponse(response);
      if (!data) return { paciente: '', cpf: '', historico_clinico: [] };
      return {
        paciente: data.paciente || '',
        cpf: data.cpf || '',
        historico_clinico: (data.historico_clinico || []).map((item: BackendProntuarioItem) => ({
          id: item.id,
          data_registro: item.data_registro,
          // ===== NOVOS CAMPOS =====
          data_atendimento: item.data_atendimento || null,
          paciente_oncologico: item.paciente_oncologico || false,
          descricao_clinica: item.descricao_clinica,
          dados_dinamicos: item.dados_dinamicos || {},
          profissional_nome: item.profissional_nome || item.professional_nome || 'Profissional da Saúde',
          professional_nome: item.profissional_nome || item.professional_nome || 'Profissional da Saúde',
          procedimentos: item.procedimentos || []
        }))
      };
    } catch (err) {
      console.warn(`[API] Não foi possível obter o prontuário da paciente ID ${patientId}:`, err);
      return { paciente: '', cpf: '', historico_clinico: [] };
    }
  },

  async fetchHistoricoProntuario(patientId: string | number): Promise<BackendProntuarioResponse | null> {
    return this.getProntuarioHistory(patientId);
  },

  async getAtendimentoPorAgendamento(agendamentoId: number): Promise<any | null> {
    return null;
  },

  async createPreventivo(patientId: string | number, data: {
    epitelio_representado?: string;
    microbiologia?: string;
    resultado?: string;
    conduta?: string;
  }): Promise<{ success: boolean; msg?: string; error?: string }> {
    try {
      const url = getApiUrl(`/pacientes/${patientId}/preventivos`);
      const response = await fetchWithPolicy(url, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(data) });
      const res = await safeJsonResponse(response);
      if (!response.ok || !res) {
        return { success: false, error: res?.msg || 'Erro ao registrar laudo preventivo.' };
      }
      return { success: true, msg: res.msg };
    } catch (err) {
      return { success: false, error: 'Erro de rede.' };
    }
  },

  async fetchHistoricoPreventivos(patientId: string | number): Promise<BackendPreventivo[]> {
    try {
      const url = getApiUrl(`/pacientes/${patientId}/preventivos`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const data = await safeJsonResponse<BackendPreventivo[]>(response);
      return data || [];
    } catch (err) {
      console.warn(`[API] Erro ao carregar exames preventivos do paciente ID ${patientId}:`, err);
      return [];
    }
  },

  // === 6. AGENDAMENTOS & ESPECIALIDADES ===
  async fetchEspecialidades(incluirInativos = false): Promise<BackendSpecialty[]> {
    try {
      const queryParam = incluirInativos ? '?incluir_inativos=true' : '';
      const url = getApiUrl(`/agendamentos/especialidades${queryParam}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const data = await safeJsonResponse<BackendSpecialty[]>(response);
      return data || [];
    } catch (err) {
      console.warn('[API] Erro ao carregar especialidades:', err);
      return [];
    }
  },

  async getEspecialidades(): Promise<BackendSpecialty[]> {
    return this.fetchEspecialidades(false);
  },

  async cadastrarEspecialidade(dados: {
    nome: string;
    area_atuacao: string;
    descricao_preparo?: string;
    recorrente?: boolean;
    intervalo_meses?: number | null;
    ordem_exibicao?: number;
    especialista_ids?: number[];
  }): Promise<BackendSpecialty> {
    const url = getApiUrl('/agendamentos/especialidades');
    const response = await fetchWithPolicy(url, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(dados) });
    const data = await safeJsonResponse<BackendSpecialty>(response);
    if (!response.ok || !data) {
      throw new Error('Erro ao cadastrar especialidade.');
    }
    return data;
  },

  async atualizarEspecialidade(
    id: number,
    dados: Partial<{
      nome: string;
      area_atuacao: string;
      descricao_preparo: string;
      recorrente: boolean;
      intervalo_meses: number | null;
      ativo: boolean;
      ordem_exibicao: number;
      especialista_ids?: number[];
    }>
  ): Promise<BackendSpecialty> {
    const url = getApiUrl(`/agendamentos/especialidades/${id}`);
    const response = await fetchWithPolicy(url, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(dados) });
    const data = await safeJsonResponse<BackendSpecialty>(response);
    if (!response.ok || !data) {
      throw new Error('Erro ao atualizar especialidade.');
    }
    return data;
  },

  async reordenarEspecialidades(ordem: Array<{ id: number; ordem_exibicao: number }>): Promise<{ success: boolean; error?: string }> {
    try {
      const url = getApiUrl('/agendamentos/especialidades/reordenar');
      const response = await fetchWithPolicy(url, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify({ ordem }) });
      const data = await safeJsonResponse(response);
      if (!response.ok) {
        return { success: false, error: data?.msg || 'Erro ao reordenar especialidades.' };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: 'Erro de rede ao reordenar especialidades.' };
    }
  },

  async fetchAgendaProfessionals(especialidadeId?: number): Promise<BackendProfessional[]> {
    const query = especialidadeId ? `?especialidade_id=${encodeURIComponent(especialidadeId)}&ativo=true` : '?ativo=true';
    const response = await fetchWithPolicy(getApiUrl(`/agendamentos/profissionais${query}`), {
      method: 'GET',
      headers: getHeaders(true)
    });
    const data = await safeJsonResponse<unknown>(response);
    if (!response.ok || !Array.isArray(data)) {
      throw new Error(getApiErrorMessage(data, 'Não foi possível carregar as profissionais.'));
    }
    return data as BackendProfessional[];
  },

  async fetchAgendaRules(filters: AgendaRuleFilters = {}): Promise<BackendAgendaRule[]> {
    const params = new URLSearchParams();
    if (filters.especialidade_id !== undefined) params.set('especialidade_id', String(filters.especialidade_id));
    if (filters.profissional_id !== undefined) params.set('profissional_id', String(filters.profissional_id));
    if (filters.tipo) params.set('tipo', filters.tipo);
    if (filters.ativo !== undefined) params.set('ativo', String(filters.ativo));

    const query = params.toString() ? `?${params.toString()}` : '';
    const response = await fetchWithPolicy(getApiUrl(`/agendamentos/disponibilidades${query}`), {
      method: 'GET',
      headers: getHeaders(true)
    });
    const data = await safeJsonResponse<unknown>(response);
    if (!response.ok || !Array.isArray(data)) {
      throw new Error(getApiErrorMessage(data, 'Não foi possível carregar as regras de agenda.'));
    }
    return data as BackendAgendaRule[];
  },

  async createAgendaRule(payload: CreateAgendaRulePayload): Promise<AgendaMutationResult<BackendAgendaRule>> {
    try {
      const response = await fetchWithPolicy(getApiUrl('/agendamentos/disponibilidades'), {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await safeJsonResponse<unknown>(response);
      if (!response.ok || !data || typeof data !== 'object' || !('id' in data)) {
        return {
          success: false,
          error: getApiErrorMessage(data, `Erro ao criar regra (${response.status}).`)
        };
      }
      return { success: true, data: data as BackendAgendaRule };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro de rede ao criar regra.'
      };
    }
  },

  async updateAgendaRule(id: number, payload: Partial<CreateAgendaRulePayload>): Promise<AgendaMutationResult<BackendAgendaRule>> {
    try {
      const response = await fetchWithPolicy(getApiUrl(`/agendamentos/disponibilidades/${id}`), {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await safeJsonResponse<unknown>(response);
      if (!response.ok || !data || typeof data !== 'object' || !('id' in data)) {
        return {
          success: false,
          error: getApiErrorMessage(data, `Erro ao atualizar regra (${response.status}).`)
        };
      }
      return { success: true, data: data as BackendAgendaRule };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro de rede ao atualizar regra.'
      };
    }
  },

  async toggleAgendaRule(id: number, ativo: boolean): Promise<AgendaMutationResult<BackendAgendaRule>> {
    try {
      const response = await fetchWithPolicy(getApiUrl(`/agendamentos/disponibilidades/${id}/status`), {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify({ ativo })
      });
      const data = await safeJsonResponse<unknown>(response);
      if (!response.ok || !data || typeof data !== 'object' || !('id' in data)) {
        return {
          success: false,
          error: getApiErrorMessage(data, `Erro ao atualizar status (${response.status}).`)
        };
      }
      return { success: true, data: data as BackendAgendaRule };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro de rede ao atualizar status.'
      };
    }
  },

  async fetchAvailableSlots(params: AvailableSlotQuery): Promise<BackendAvailableSlot[]> {
    const query = new URLSearchParams({
      especialidade_id: String(params.especialidade_id),
      inicio: params.inicio,
      fim: params.fim
    });
    if (params.profissional_id !== undefined) {
      query.set('profissional_id', String(params.profissional_id));
    }

    const response = await fetchWithPolicy(getApiUrl(`/agendamentos/horarios-disponiveis?${query.toString()}`), {
      method: 'GET',
      headers: getHeaders(true)
    });
    const data = await safeJsonResponse<unknown>(response);
    if (!response.ok || !Array.isArray(data)) {
      throw new Error(getApiErrorMessage(data, 'Não foi possível carregar os horários disponíveis.'));
    }
    return data as BackendAvailableSlot[];
  },

  // === CREATE AGENDAMENTO COM PROFISSIONAL_ID ===
  async createAgendamento(data: {
    paciente_id?: number;
    nome: string;
    cpf: string;
    telefone: string;
    especialidade_id: number;
    profissional_id?: number;
    data: string;
    horario: string;
  }): Promise<{ success: boolean; error?: string; agendamento_id?: number; cadastro_parcial?: boolean }> {
    try {
      let targetPacienteId = data.paciente_id;

      if (!targetPacienteId) {
        const cleanedCpf = data.cpf.replace(/\D/g, '');
        const cleanedTelefone = data.telefone.replace(/\D/g, '');
        const createRes = await this.createPatient({
          nome: data.nome,
          cpf: cleanedCpf,
          telefone: cleanedTelefone,
          cadastro_parcial: true,
          data_nascimento: null,
          sexo: 'Feminino',
          raca_cor: 'Não Declarada'
        });

        if (!createRes.success || !createRes.patient) {
          return { 
            success: false, 
            error: createRes.error || 'Não foi possível salvar o pré-cadastro da paciente.' 
          };
        }
        
        targetPacienteId = Number(createRes.patient.id);
        if (isNaN(targetPacienteId)) {
          const apenasNumeros = String(createRes.patient.id).replace(/\D/g, '');
          targetPacienteId = Number(apenasNumeros);
        }
      }

      if (!targetPacienteId || isNaN(targetPacienteId)) {
        return { success: false, error: 'ID do paciente inválido ou não gerado corretamente pelo banco de dados.' };
      }

      const dataFormatada = data.data.includes('T') ? data.data.split('T')[0] : data.data;
      const payload: Record<string, string | number> = {
        paciente_id: Number(targetPacienteId),
        especialidade_id: Number(data.especialidade_id),
        data: dataFormatada,
        horario: data.horario.trim()
      };

      if (data.profissional_id) {
        payload.profissional_id = Number(data.profissional_id);
      }

      const url = getApiUrl('/agendamentos/');
      const response = await fetchWithPolicy(url, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(payload)
      });

      const result = await safeJsonResponse(response);
      if (!response.ok || !result) {
        return { 
          success: false, 
          error: result?.msg || result?.message || `Erro do servidor (${response.status}): Verifique as regras de validação.` 
        };
      }

      return {
        success: true,
        agendamento_id: result.id,
        cadastro_parcial: !data.paciente_id
      };

    } catch (err: any) {
      console.warn("[API] Falha na requisição createAgendamento:", err);
      return { success: false, error: 'Erro de rede ou conexão com o servidor de agendamentos.' };
    }
  },

  async fetchAgendamentos(apenasPreCadastro = false): Promise<BackendAgendamento[]> {
    const queryParam = apenasPreCadastro ? '?apenas_pre_cadastro=true' : '';
    const url = getApiUrl(`/agendamentos${queryParam}`);
    const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
    const data = await safeJsonResponse<BackendAgendamento[]>(response);
    return Array.isArray(data) ? data : [];
  },

  async getAgendamentosPorData(data: string): Promise<BackendAgendamento[]> {
    try {
      const url = getApiUrl(`/agendamentos?data=${data}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const result = await safeJsonResponse<BackendAgendamento[]>(response);
      return result || [];
    } catch (err) {
      console.warn(`[API] Erro ao buscar agendamentos para a data ${data}:`, err);
      return [];
    }
  },

  async updateAgendamentoStatus(id: number, status: 'confirmado' | 'em_atendimento' | 'realizado' | 'faltou' | 'cancelado'): Promise<{ success: boolean; error?: string }> {
    try {
      const url = getApiUrl(`/agendamentos/${id}/status`);
      const response = await fetchWithPolicy(url, {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify({ status })
      });
      const errData = await safeJsonResponse(response);
      if (!response.ok) {
        return { success: false, error: errData?.erro || errData?.error || 'Erro ao atualizar status.' };
      }
      return { success: true };
    } catch (err) {
      console.warn(`[API] Erro ao atualizar status do agendamento ${id}:`, err);
      return { success: false, error: 'Erro de rede ao atualizar status.' };
    }
  },

  async fetchAgendamentosByPaciente(pacienteId: string | number): Promise<PacienteAgendamentoResponse[]> {
    try {
      const url = getApiUrl(`/agendamentos/paciente/${pacienteId}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) return [];
      const data = await safeJsonResponse<PacienteAgendamentoResponse[]>(response);
      return data || [];
    } catch (err) {
      console.warn(`[API] Erro ao buscar agendamentos da paciente ID ${pacienteId}:`, err);
      return [];
    }
  },

  // === 7. RELATÓRIOS E PRESTAÇÃO DE CONTAS ===
  async fetchSinteseRelatorio(ano?: number, apenasOncologico?: boolean): Promise<BackendSinteseRelatorioResponse | null> {
    try {
      const params = new URLSearchParams();
      if (ano) params.set('ano', String(ano));
      if (apenasOncologico !== undefined) params.set('oncologico', String(apenasOncologico));
      
      const queryString = params.toString() ? `?${params.toString()}` : '';
      const url = getApiUrl(`/relatorios/atendimentos/sintese${queryString}`);
      const response = await fetchWithPolicy(url, {
        method: 'GET',
        headers: getHeaders(true)
      });
      if (!response.ok) return null;
      return await safeJsonResponse<BackendSinteseRelatorioResponse>(response);
    } catch (err) {
      console.warn('[API] Erro ao carregar síntese do relatório:', err);
      return null;
    }
  },

  async downloadRelatorioCSV(ano?: number): Promise<void> {
    try {
      const queryParam = ano ? `?ano=${ano}` : '';
      const url = getApiUrl(`/relatorios/atendimentos/exportar/csv${queryParam}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) throw new Error('Erro ao gerar relatório CSV.');
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `prestacao_contas_atendimentos_${ano || new Date().getFullYear()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.warn('[API] Erro no download do relatório CSV:', err);
      throw err;
    }
  },

  async downloadRelatorioPDF(ano?: number): Promise<void> {
    try {
      const queryParam = ano ? `?ano=${ano}` : '';
      const url = getApiUrl(`/relatorios/atendimentos/exportar/pdf${queryParam}`);
      const response = await fetchWithPolicy(url, { method: 'GET', headers: getHeaders(true) });
      if (!response.ok) throw new Error('Erro ao gerar relatório PDF.');
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `sintese_numerica_${ano || new Date().getFullYear()}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.warn('[API] Erro no download do relatório PDF:', err);
      throw err;
    }
  },

  // === 8. GESTÃO DE ACESSO DE USUÁRIOS ===
  async updateLoginAccess(id: string | number, podeLogin: boolean): Promise<{ success: boolean; data?: BackendUser; error?: string }> {
    try {
      const url = getApiUrl(`/auth/usuarios/${id}/acesso`);
      const response = await fetchWithPolicy(url, {
        method: 'PATCH',
        headers: getHeaders(true),
        body: JSON.stringify({ pode_login: podeLogin })
      });
      const data = await safeJsonResponse(response);
      if (!response.ok || !data) {
        return { success: false, error: data?.erro || data?.msg || 'Erro ao atualizar acesso.' };
      }
      return { success: true, data: data.usuario || data };
    } catch (err) {
      console.error('[API] Erro em updateLoginAccess:', err);
      return { success: false, error: 'Erro de rede.' };
    }
  },

  // === AUXILIARES INTERNOS DE MAPEAMENTO ===
  mapBackendToFrontend(p: BackendPatient): UserRegistration {
    return {
      id: String(p.id || `REG-${p.cpf}`),
      cns: p.cns || '',
      name: p.nome,
      phone: p.telefone,
      whatsapp: p.telefone,
      email: p.email || '',
      birthDate: p.data_nascimento || '',
      age: p.data_nascimento ? this.calculateAge(p.data_nascimento) : 0,
      cpf: p.cpf ? p.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : '',
      gender: p.sexo || 'Feminino',
      raceColor: p.raca_cor || 'Não Declarada',
      isPartial: p.cadastro_parcial ?? false,
      address: p.rua ? `${p.rua}, ${p.numero || 'S/N'}` : '',
      neighborhood: p.bairro || '',
      city: p.cidade || 'Tubarão',
      state: p.estado || 'SC',
      cep: p.cep || '',
      number: p.numero || '',
      complement: p.complement || '',
      nationality: 'Brasileira',
      occupation: p.profissao || '',
      maritalStatus: p.estado_civil || 'Solteira',
      education: '',
      medicalHistory: p.diagnostico || '',
      medications: '',
      menopause: 'nao',
      therapy: 'nao',
      physiotherapy: 'nao',
      nutritionalSupport: 'nao',
      observations: p.diagnostico || '',
      status: p.status || 'Ativo',
      createdAt: p.data_cadastro || new Date().toISOString(),
      rg: p.rg || '',
      contatoEmergencia: p.contato_emergencia || '',
      telefoneEmergencia: p.telefone_emergencia || ''
    };
  },

  calculateAge(birthDateString: string): number {
    if (!birthDateString) return 0;
    const today = new Date();
    const birthDateObj = new Date(birthDateString);
    if (isNaN(birthDateObj.getTime())) return 0;
    let age = today.getFullYear() - birthDateObj.getFullYear();
    const monthDiff = today.getMonth() - birthDateObj.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDateObj.getDate())) {
      age--;
    }
    return age >= 0 ? age : 0;
  }
};