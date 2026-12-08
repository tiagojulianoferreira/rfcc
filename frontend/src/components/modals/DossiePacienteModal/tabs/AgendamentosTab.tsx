// src/components/modals/DossiePacienteModal/tabs/AgendamentosTab.tsx

import React from 'react';
import { Calendar, Clock, User, FileText } from 'lucide-react';
import { BackendAgendamento } from '../../../../services/api';
import { STATUS_LABELS, STATUS_COLORS } from '../constants';
import { Alert, LoadingState } from '../../../ui/FeedbackStates';

interface AgendamentosTabProps {
  agendamentos: BackendAgendamento[];
  isLoading?: boolean;
  error?: string | null;
  onRefresh?: () => void;
  onOpenDossieAtendimento?: () => void;
  onReschedule?: (agendamento: BackendAgendamento) => void;
}

export const AgendamentosTab: React.FC<AgendamentosTabProps> = ({
  agendamentos,
  isLoading = false,
  error = null,
  onRefresh,
  onOpenDossieAtendimento,
  onReschedule,
}) => {
  const formatDisplayDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const getStatusColor = (status: string) => {
    return STATUS_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const getStatusLabel = (status: string) => {
    return STATUS_LABELS[status] || status;
  };

  if (isLoading) {
    return <LoadingState label="Carregando agendamentos da paciente..." />;
  }

  if (error) {
    return (
      <Alert variant="error" title="Agendamentos indisponíveis" onRetry={onRefresh}>
        {error}
      </Alert>
    );
  }

  if (agendamentos.length === 0) {
    return (
      <div className="bg-brand-bg-card p-8 text-center text-sm text-brand-text-secondary rounded-2xl italic border border-brand-border">
        Nenhum agendamento encontrado.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-brand-bg-card p-4 rounded-xl border border-brand-border">
        <div>
          <h4 className="text-sm font-extrabold text-brand-primary uppercase tracking-wider">
            Histórico de agendamentos
          </h4>
          <p className="text-xs text-brand-text-secondary">Todos os agendamentos desta paciente.</p>
        </div>
        <button
          onClick={onRefresh}
          className="px-3 py-1.5 bg-brand-accent-strong text-brand-on-accent rounded-lg text-xs font-medium hover:bg-brand-accent-strong-hover transition-colors flex items-center gap-1"
        >
          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
          Atualizar
        </button>
      </div>

      <div className="space-y-3">
        {agendamentos.map((ag) => {
          const color = getStatusColor(ag.status);
          const label = getStatusLabel(ag.status);
          const isCancelled = ag.status === 'cancelado' || ag.status === 'faltou';
          const isCompleted = ag.status === 'realizado';
          const isConfirmed = ag.status === 'confirmado';

          return (
            <div
              key={ag.id}
              className={`bg-brand-bg-card p-4 rounded-xl border shadow-sm hover:shadow-md transition-shadow ${
                isCancelled
                  ? 'border-brand-border opacity-70'
                  : isCompleted
                  ? 'border-emerald-200'
                  : 'border-brand-border'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-brand-primary truncate">
                      {ag.especialidade?.nome || 'Atendimento Geral'}
                    </span>
                    <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${color}`}>
                      {label}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-xs text-brand-text-secondary flex-wrap">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {formatDisplayDate(ag.data)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {ag.horario}
                    </span>
                    {ag.profissional_id && (
                      <span className="flex items-center gap-1 text-brand-text-secondary opacity-70">
                        <User className="w-3.5 h-3.5" aria-hidden="true" />
                        ID: {ag.profissional_id}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {isConfirmed && onReschedule && (
                    <button
                      onClick={() => onReschedule(ag)}
                      className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                    >
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Remarcar
                    </button>
                  )}
                  <button
                    onClick={onOpenDossieAtendimento}
                    className="px-3 py-1.5 bg-brand-primary hover:bg-brand-primary-hover text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    Ver atendimento
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};