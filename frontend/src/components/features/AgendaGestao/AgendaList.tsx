// src/components/features/AgendaGestao/AgendaList.tsx

import React from 'react';
import { CalendarClock } from 'lucide-react';
import { BackendAgendaRule, BackendSpecialty } from '../../../services/api';
import { AgendaRuleStatusFilter } from './types';
import { AgendaFilters } from './AgendaFilters';
import { AgendaRuleCard } from './AgendaRuleCard';
import { EmptyState, LoadingState } from '../../ui/FeedbackStates';

interface AgendaListProps {
  rules: BackendAgendaRule[];
  filteredRules: BackendAgendaRule[];
  isLoading: boolean;
  filterStatus: AgendaRuleStatusFilter;
  filterSpecialty: string;
  especialidades: BackendSpecialty[];
  updatingRuleId: number | null;
  onStatusChange: (status: AgendaRuleStatusFilter) => void;
  onSpecialtyChange: (specialtyId: string) => void;
  onToggleRule: (rule: BackendAgendaRule) => void;
}

export const AgendaList: React.FC<AgendaListProps> = ({
  filteredRules,
  isLoading,
  filterStatus,
  filterSpecialty,
  especialidades,
  updatingRuleId,
  onStatusChange,
  onSpecialtyChange,
  onToggleRule,
}) => {
  return (
    <section
      className="bg-brand-bg-card rounded-2xl border border-brand-border p-6 shadow-sm"
      aria-labelledby="agenda-rules-title"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-brand-border pb-4 mb-5">
        <div>
          <h2 id="agenda-rules-title" className="text-lg font-bold text-brand-primary">
            Regras cadastradas
          </h2>
          <p className="text-xs text-brand-text-secondary mt-1">
            {filteredRules.length} regra(s)
          </p>
        </div>
      </div>

      <AgendaFilters
        filterStatus={filterStatus}
        filterSpecialty={filterSpecialty}
        especialidades={especialidades}
        onStatusChange={onStatusChange}
        onSpecialtyChange={onSpecialtyChange}
      />

      {isLoading ? (
        <LoadingState label="Carregando..." />
      ) : filteredRules.length === 0 ? (
        <EmptyState
          title="Nenhuma regra encontrada"
          description="Ajuste os filtros ou cadastre uma nova regra."
          icon={<CalendarClock className="w-8 h-8" />}
        />
      ) : (
        <div className="space-y-3" role="list" aria-label="Regras de disponibilidade">
          {filteredRules.map((rule) => (
            <AgendaRuleCard
              key={rule.id}
              rule={rule}
              isUpdating={updatingRuleId === rule.id}
              onToggle={onToggleRule}
            />
          ))}
        </div>
      )}
    </section>
  );
};