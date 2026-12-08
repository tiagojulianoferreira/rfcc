// src/components/features/AgendaGestao/utils.ts

import { AgendaRuleDraft } from './types';
import { CreateAgendaRulePayload } from '../../../services/api';

/**
 * Converte o rascunho do formulário para o payload da API
 */
export const toDraftPayload = (draft: AgendaRuleDraft): CreateAgendaRulePayload => ({
  especialidade_id: draft.tipo === 'bloqueio' ? draft.especialidadeId || null : draft.especialidadeId,
  profissional_id: draft.profissionalId,
  tipo: draft.tipo,
  dia_semana: draft.tipo === 'recorrente' ? draft.diaSemana : null,
  data_especifica: draft.tipo === 'data_especifica' || draft.tipo === 'bloqueio'
    ? draft.dataEspecifica || null
    : null,
  hora_inicio: draft.horaInicio,
  hora_fim: draft.horaFim,
  duracao_minutos: draft.duracaoMinutos,
  intervalo_minutos: draft.intervaloMinutos,
  limite_vagas: draft.limiteVagas,
  vigencia_inicio: draft.vigenciaInicio || null,
  vigencia_fim: draft.vigenciaFim || null,
  local_atendimento: draft.localAtendimento.trim() || null,
  observacoes: draft.observacoes.trim() || null,
  ativo: true
});

/**
 * Valida o rascunho do formulário
 */
export const validateDraft = (draft: AgendaRuleDraft): string | null => {
  if (draft.tipo !== 'bloqueio' && !draft.especialidadeId) {
    return 'Selecione uma especialidade.';
  }
  if (!draft.profissionalId) {
    return 'Selecione o profissional responsável.';
  }
  if (draft.tipo === 'recorrente' && (draft.diaSemana < 0 || draft.diaSemana > 6)) {
    return 'Selecione um dia válido.';
  }
  if ((draft.tipo === 'data_especifica' || draft.tipo === 'bloqueio') && !draft.dataEspecifica) {
    return 'Informe a data da regra.';
  }
  if (draft.horaInicio >= draft.horaFim) {
    return 'O horário inicial deve ser anterior ao horário final.';
  }
  if (draft.duracaoMinutos <= 0) {
    return 'A duração deve ser maior que zero.';
  }
  if (draft.intervaloMinutos < 0) {
    return 'O intervalo não pode ser negativo.';
  }
  if (draft.limiteVagas <= 0) {
    return 'O limite de vagas deve ser maior que zero.';
  }
  if (draft.vigenciaInicio && draft.vigenciaFim && draft.vigenciaInicio > draft.vigenciaFim) {
    return 'A vigência inicial deve ser anterior ao fim.';
  }
  return null;
};