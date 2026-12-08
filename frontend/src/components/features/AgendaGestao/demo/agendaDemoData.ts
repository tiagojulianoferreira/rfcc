// src/components/features/AgendaGestao/demo/agendaDemoData.ts

import { BackendAgendaRule, BackendProfessional, BackendSpecialty } from '../../../../services/api';

/**
 * Especialidade sintética para modo demo
 */
export const demoSpecialty: BackendSpecialty = {
  id: 9001,
  nome: 'Especialidade sintética',
  area_atuacao: 'Demonstração',
  recorrente: true,
  ativo: true
};

/**
 * Profissional sintético para modo demo
 */
export const demoProfessional: BackendProfessional = {
  id: 9001,
  nome: 'Profissional sintética',
  perfil: 'Enfermeira',
  ativo: true,
  especialidades: [{ id: demoSpecialty.id, nome: demoSpecialty.nome }]
};

/**
 * Regras de agenda sintéticas para modo demo
 */
export const demoRules: BackendAgendaRule[] = [
  {
    id: 9001,
    especialidade_id: demoSpecialty.id,
    especialidade: demoSpecialty,
    profissional_id: demoProfessional.id,
    profissional: {
      id: demoProfessional.id,
      nome: demoProfessional.nome,
      perfil: demoProfessional.perfil
    },
    tipo: 'recorrente',
    dia_semana: 0,
    data_especifica: null,
    hora_inicio: '08:00',
    hora_fim: '12:00',
    duracao_minutos: 30,
    intervalo_minutos: 0,
    limite_vagas: 1,
    vigencia_inicio: null,
    vigencia_fim: null,
    local_atendimento: 'Consultório sintético',
    observacoes: null,
    ativo: true,
    criado_por_id: null,
    criado_em: null,
    atualizado_em: null
  }
];

/**
 * Delay para simular requisições no modo demo
 */
export const demoDelay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));