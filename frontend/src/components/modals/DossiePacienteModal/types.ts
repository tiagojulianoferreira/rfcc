// src/components/modals/DossiePacienteModal/types.ts

import { UserRegistration, RFCCUser, Appointment } from '../../../types';
import { BackendAgendamento } from '../../../services/api';
import { CampoSchema } from '../../DynamicFormRenderer';

export type DossierTab = 'atendimento' | 'laudos' | 'cadastral' | 'agendamentos';

export interface ProcedimentoItem {
  id: number;
  nome: string;
  categoria: string;
}

export interface TemplateProntuarioItem {
  id: number;
  titulo: string;
  categoria: string;
  descricao?: string;
  campos_schema: CampoSchema[];
}

export interface HistoricoItem {
  id: number;
  data_registro: string;
  descricao_clinica: string;
  dados_dinamicos?: Record<string, any>;
  profissional_nome: string;
  procedimentos: ProcedimentoItem[];
}

export interface PreventivoItem {
  id: number;
  data_registro: string;
  epitelio_representado?: string;
  microbiologia?: string;
  resultado?: string;
  conduta?: string;
  profissional_nome: string;
}

export interface DossiePacienteModalProps {
  isOpen: boolean;
  onClose: () => void;
  paciente: UserRegistration | null;
  currentUser: RFCCUser;
  agendamentoId?: number | null;
  initialTab?: DossierTab;
  onSuccessRefresh?: () => void;
}