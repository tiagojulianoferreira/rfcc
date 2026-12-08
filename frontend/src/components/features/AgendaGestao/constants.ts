// src/components/features/AgendaGestao/constants.ts

import { AgendaRuleDraft } from './types';
import { BackendAgendaRuleType } from '../../../services/api';

/**
 * Dias da semana
 */
export const DAYS_OF_WEEK = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo'
] as const;

/**
 * Tipos de disponibilidade
 */
export const AVAILABILITY_TYPES: BackendAgendaRuleType[] = [
  'recorrente',
  'data_especifica',
  'bloqueio'
];

/**
 * Estado inicial do formulário
 */
export const initialDraft: AgendaRuleDraft = {
  especialidadeId: 0,
  profissionalId: 0,
  tipo: 'recorrente',
  diaSemana: 0,
  dataEspecifica: '',
  horaInicio: '08:00',
  horaFim: '12:00',
  duracaoMinutos: 30,
  intervaloMinutos: 0,
  limiteVagas: 1,
  vigenciaInicio: '',
  vigenciaFim: '',
  localAtendimento: '',
  observacoes: ''
};

/**
 * Formata o dia da semana para exibição
 */
export const formatRuleDay = (day: number | null): string => {
  if (day === null || day < 0 || day > 6) return '—';
  return DAYS_OF_WEEK[day];
};

/**
 * Formata o tipo da regra para exibição
 */
export const formatRuleType = (rule: { 
  tipo: BackendAgendaRuleType; 
  dia_semana: number | null; 
  data_especifica: string | null 
}): string => {
  if (rule.tipo === 'recorrente') return formatRuleDay(rule.dia_semana);
  if (rule.tipo === 'data_especifica') return rule.data_especifica || 'Data não informada';
  return 'Bloqueio';
};