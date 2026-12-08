// src/components/modals/DossiePacienteModal/constants.ts

import { TemplateProntuarioItem } from './types';

/**
 * Templates padrão de formulários clínicos
 * Sincronizados com seed_templates.py do backend
 */
export const DEFAULT_TEMPLATES: TemplateProntuarioItem[] = [
  {
    id: 1,
    titulo: 'Exame Citopatológico (Papanicolau)',
    categoria: 'Preventivo',
    descricao: 'Formulário para anamnese e registro de coleta do colo do útero.',
    campos_schema: [
      {
        id: 'dum',
        label: 'Data da Última Menstruação (DUM)',
        tipo: 'date',
        obrigatorio: true,
      },
      {
        id: 'uso_anticoncepcional',
        label: 'Uso de contraceptivos?',
        tipo: 'select',
        opcoes: ['Não utiliza', 'Oral (Pílula)', 'Injetável', 'DIU', 'Laqueadura/Histerectomia'],
        obrigatorio: false,
      },
      {
        id: 'queixas_sintomas',
        label: 'Sintomas / queixas atuais',
        tipo: 'multiselect',
        opcoes: ['Assintomática', 'Corrimento', 'Prurido', 'Sangramento pós-coito', 'Dor pélvica'],
        obrigatorio: false,
      },
      {
        id: 'epitelio_representado',
        label: 'Epitélio representado',
        tipo: 'select',
        opcoes: ['Escamoso', 'Glandular', 'Metaplásico', 'Escamoso e Glandular'],
        obrigatorio: true,
      },
      {
        id: 'resultado_citopatologico',
        label: 'Resultado citopatológico',
        tipo: 'select',
        opcoes: [
          'Dentro dos limites da normalidade',
          'Alterações celulares benignas',
          'Atipias de significado indeterminado (ASC-US / ASC-H)',
          'Lesão intraepitelial de baixo grau (LSIL)',
          'Lesão intraepitelial de alto grau (HSIL)',
        ],
        obrigatorio: true,
      },
      {
        id: 'conduta_sugerida',
        label: 'Conduta sugerida',
        tipo: 'select',
        opcoes: [
          'Repetir exame em 3 anos (rotina)',
          'Repetir exame em 1 ano',
          'Repetir exame em 6 meses',
          'Encaminhar para Colposcopia / Biópsia',
        ],
        obrigatorio: true,
      },
    ],
  },
  {
    id: 2,
    titulo: 'Exame Clínico das Mamas (Mastologia)',
    categoria: 'Mastologia',
    descricao: 'Anamnese e registro de palpação das mamas e axilas.',
    campos_schema: [
      {
        id: 'historico_cancer_mama_familia',
        label: 'Histórico familiar de câncer de mama/ovário?',
        tipo: 'radio',
        opcoes: ['Sim (parentes de 1º grau)', 'Sim (outros parentes)', 'Não'],
        obrigatorio: true,
      },
      {
        id: 'palpacao_mama_direita',
        label: 'Mama direita',
        tipo: 'select',
        opcoes: ['Sem alterações', 'Nódulo palpável', 'Espessamento', 'Descarga papilar'],
        obrigatorio: true,
      },
      {
        id: 'palpacao_mama_esquerda',
        label: 'Mama esquerda',
        tipo: 'select',
        opcoes: ['Sem alterações', 'Nódulo palpável', 'Espessamento', 'Descarga papilar'],
        obrigatorio: true,
      },
      {
        id: 'solicitacao_imagem',
        label: 'Exames de imagem solicitados',
        tipo: 'multiselect',
        opcoes: ['Mamografia (rastreamento)', 'Mamografia (diagnóstica)', 'Ultrassonografia de mamas', 'Nenhum'],
        obrigatorio: false,
      },
    ],
  },
  {
    id: 3,
    titulo: 'Triagem e Acolhimento Geral',
    categoria: 'Triagem',
    descricao: 'Ficha para primeiro atendimento e sinais vitais.',
    campos_schema: [
      {
        id: 'pressao_arterial',
        label: 'Pressão arterial (PA)',
        tipo: 'text',
        obrigatorio: false,
      },
      {
        id: 'peso_kg',
        label: 'Peso (kg)',
        tipo: 'text',
        obrigatorio: false,
      },
      {
        id: 'motivo_consulta',
        label: 'Motivo da consulta',
        tipo: 'select',
        opcoes: ['Exame de rotina', 'Sintomas / dor', 'Retorno de exames', 'Encaminhamento médico'],
        obrigatorio: true,
      },
    ],
  },
];

/**
 * Status e cores para agendamentos
 */
export const STATUS_LABELS: Record<string, string> = {
  confirmado: 'Confirmado',
  em_atendimento: 'Em atendimento',
  realizado: 'Realizado',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
};

export const STATUS_COLORS: Record<string, string> = {
  confirmado: 'bg-blue-100 text-blue-700 border-blue-200',
  em_atendimento: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  realizado: 'bg-green-100 text-green-700 border-green-200',
  faltou: 'bg-red-100 text-red-700 border-red-200',
  cancelado: 'bg-gray-100 text-gray-700 border-gray-200',
};