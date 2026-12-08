// src/components/features/AgendaGestao/AgendaFilters.tsx

import React from 'react';
import { AgendaRuleStatusFilter } from './types';
import { BackendSpecialty } from '../../../services/api';

interface AgendaFiltersProps {
  filterStatus: AgendaRuleStatusFilter;
  filterSpecialty: string;
  especialidades: BackendSpecialty[];
  onStatusChange: (status: AgendaRuleStatusFilter) => void;
  onSpecialtyChange: (specialtyId: string) => void;
}

const selectClass =
  'w-full px-3 py-2.5 rounded-xl border border-brand-border bg-brand-bg-page/60 text-sm text-brand-text-primary focus:border-brand-accent-strong focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/20 transition';

export const AgendaFilters: React.FC<AgendaFiltersProps> = ({
  filterStatus,
  filterSpecialty,
  especialidades,
  onStatusChange,
  onSpecialtyChange,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
      <select
        aria-label="Filtrar por especialidade"
        value={filterSpecialty}
        onChange={(event) => onSpecialtyChange(event.target.value)}
        className={selectClass}
      >
        <option value="all">Todas as especialidades</option>
        {especialidades.map((specialty) => (
          <option key={specialty.id} value={String(specialty.id)}>
            {specialty.nome}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por status"
        value={filterStatus}
        onChange={(event) => onStatusChange(event.target.value as AgendaRuleStatusFilter)}
        className={selectClass}
      >
        <option value="all">Todos</option>
        <option value="active">Ativas</option>
        <option value="inactive">Inativas</option>
      </select>
    </div>
  );
};