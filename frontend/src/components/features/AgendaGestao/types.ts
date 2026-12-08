// src/components/features/AgendaGestao/types.ts

import { BackendAgendaRuleType } from '../../../services/api';

/**
 * Tipo de filtro para status das regras
 */
export type AgendaRuleStatusFilter = 'all' | 'active' | 'inactive';

/**
 * Dados do formulário de criação/edição de regra
 */
export interface AgendaRuleDraft {
  especialidadeId: number;
  profissionalId: number;
  tipo: BackendAgendaRuleType;
  diaSemana: number;
  dataEspecifica: string;
  horaInicio: string;
  horaFim: string;
  duracaoMinutos: number;
  intervaloMinutos: number;
  limiteVagas: number;
  vigenciaInicio: string;
  vigenciaFim: string;
  localAtendimento: string;
  observacoes: string;
}