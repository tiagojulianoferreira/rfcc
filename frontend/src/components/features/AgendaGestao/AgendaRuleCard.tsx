// src/components/features/AgendaGestao/AgendaRuleCard.tsx

import React from 'react';
import { Check, CircleSlash, UserRound } from 'lucide-react';
import { BackendAgendaRule } from '../../../services/api';
import { formatRuleType } from './constants';

interface AgendaRuleCardProps {
  rule: BackendAgendaRule;
  isUpdating: boolean;
  onToggle: (rule: BackendAgendaRule) => void;
}

export const AgendaRuleCard: React.FC<AgendaRuleCardProps> = ({
  rule,
  isUpdating,
  onToggle,
}) => {
  return (
    <article className="border border-brand-border rounded-xl p-4 hover:border-brand-accent-border transition-colors bg-brand-bg-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-brand-primary text-sm">
            {rule.especialidade?.nome || 'Todas as especialidades'}
          </h3>
          <p className="text-sm text-brand-text-primary mt-1 flex items-center gap-1.5">
            <UserRound className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
            {rule.profissional?.nome || `Profissional #${rule.profissional_id}`}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            rule.ativo
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-brand-primary-light text-brand-text-secondary border border-brand-border'
          }`}
        >
          {rule.ativo ? (
            <Check className="w-3 h-3" aria-hidden="true" />
          ) : (
            <CircleSlash className="w-3 h-3" aria-hidden="true" />
          )}
          {rule.ativo ? 'Ativa' : 'Inativa'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
        <div>
          <span className="block text-brand-text-secondary">Tipo</span>
          <strong className="text-brand-text-primary">{formatRuleType(rule)}</strong>
        </div>
        <div>
          <span className="block text-brand-text-secondary">Horário</span>
          <strong className="text-brand-text-primary">
            {rule.hora_inicio}–{rule.hora_fim}
          </strong>
        </div>
        <div>
          <span className="block text-brand-text-secondary">Duração</span>
          <strong className="text-brand-text-primary">{rule.duracao_minutos} min</strong>
        </div>
        <div>
          <span className="block text-brand-text-secondary">Vagas</span>
          <strong className="text-brand-text-primary">{rule.limite_vagas}</strong>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-brand-border flex items-center justify-between gap-3">
        <span className="text-xs text-brand-text-secondary">
          {rule.local_atendimento || 'Local não informado'}
        </span>
        <button
          type="button"
          onClick={() => onToggle(rule)}
          disabled={isUpdating}
          aria-busy={isUpdating}
          className={`text-xs font-bold transition-colors ${
            isUpdating
              ? 'text-brand-text-secondary cursor-not-allowed'
              : 'text-brand-primary hover:text-brand-text-accent underline underline-offset-2'
          }`}
        >
          {isUpdating ? 'Atualizando...' : rule.ativo ? 'Desativar' : 'Ativar'}
        </button>
      </div>
    </article>
  );
};