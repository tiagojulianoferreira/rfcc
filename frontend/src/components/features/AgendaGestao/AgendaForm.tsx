// src/components/features/AgendaGestao/AgendaForm.tsx

import React, { FormEvent } from 'react';
import { Loader2, Plus, Info, UserRound } from 'lucide-react';
import { AgendaRuleDraft } from './types';
import { DAYS_OF_WEEK, AVAILABILITY_TYPES } from './constants';
import { BackendSpecialty, BackendProfessional } from '../../../services/api';
import { LoadingState, EmptyState, Alert } from '../../ui/FeedbackStates';

interface AgendaFormProps {
  draft: AgendaRuleDraft;
  especialidades: BackendSpecialty[];
  profissionais: BackendProfessional[];
  loadingEspecialidades: boolean;
  loadingProfissionais: boolean;
  isSubmitting: boolean;
  formDisabled: boolean;
  formError: string | null;
  onUpdateDraft: <K extends keyof AgendaRuleDraft>(field: K, value: AgendaRuleDraft[K]) => void;
  onSubmit: (event: FormEvent) => Promise<void>;
  onReset: () => void;
}

const inputClass =
  'w-full px-3 py-2.5 rounded-xl border border-brand-border bg-brand-bg-page/60 text-sm text-brand-text-primary disabled:bg-brand-primary-light disabled:text-brand-text-secondary focus:border-brand-accent-strong focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/20 transition';

export const AgendaForm: React.FC<AgendaFormProps> = ({
  draft,
  especialidades,
  profissionais,
  loadingEspecialidades,
  loadingProfissionais,
  isSubmitting,
  formDisabled,
  formError,
  onUpdateDraft,
  onSubmit,
  onReset,
}) => {
  return (
    <section
      className="bg-brand-bg-card rounded-2xl border border-brand-border p-6 shadow-sm"
      aria-labelledby="agenda-rule-form-title"
    >
      <div className="flex items-center gap-3 border-b border-brand-border pb-4 mb-5">
        <Plus className="w-5 h-5 text-brand-text-accent" aria-hidden="true" />
        <h2 id="agenda-rule-form-title" className="text-lg font-bold text-brand-primary">
          Nova regra
        </h2>
      </div>

      {formError && (
        <div className="mb-5">
          <Alert variant="error" title="Revise os campos">{formError}</Alert>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4" aria-busy={isSubmitting}>
        <div>
          <label
            htmlFor="agenda-specialty"
            className="block text-sm font-semibold text-brand-text-primary mb-1.5"
          >
            Especialidade {draft.tipo !== 'bloqueio' && '*'}
          </label>
          {loadingEspecialidades ? (
            <LoadingState label="Carregando..." compact />
          ) : especialidades.length === 0 ? (
            <EmptyState
              title="Nenhuma especialidade cadastrada"
              description="Cadastre uma especialidade para criar regras."
              icon={<Info className="w-5 h-5" />}
            />
          ) : (
            <select
              id="agenda-specialty"
              value={draft.especialidadeId}
              onChange={(event) => onUpdateDraft('especialidadeId', Number(event.target.value))}
              disabled={formDisabled}
              className={inputClass}
            >
              <option value={0}>
                {draft.tipo === 'bloqueio' ? 'Todas' : 'Selecione...'}
              </option>
              {especialidades.map((specialty) => (
                <option key={specialty.id} value={specialty.id}>
                  {specialty.nome}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label
            htmlFor="agenda-professional"
            className="block text-sm font-semibold text-brand-text-primary mb-1.5"
          >
            Profissional *
          </label>
          {loadingProfissionais ? (
            <LoadingState label="Carregando..." compact />
          ) : profissionais.length === 0 ? (
            <EmptyState
              title="Nenhum profissional disponível"
              description="Cadastre profissionais na Gestão de Usuários."
              icon={<UserRound className="w-5 h-5" />}
            />
          ) : (
            <select
              id="agenda-professional"
              value={draft.profissionalId}
              onChange={(event) => onUpdateDraft('profissionalId', Number(event.target.value))}
              disabled={formDisabled}
              className={inputClass}
            >
              <option value={0}>Selecione...</option>
              {profissionais.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.nome} — {professional.perfil || 'Profissional'}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <span className="block text-sm font-semibold text-brand-text-primary mb-2">Tipo *</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {AVAILABILITY_TYPES.map((type) => (
              <label
                key={type}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-all ${
                  draft.tipo === type
                    ? 'border-brand-accent-strong bg-brand-accent-light text-brand-text-accent'
                    : 'border-brand-border text-brand-text-secondary hover:bg-brand-primary-light'
                }`}
              >
                <input
                  type="radio"
                  name="agenda-rule-type"
                  checked={draft.tipo === type}
                  onChange={() => onUpdateDraft('tipo', type)}
                  disabled={formDisabled}
                  className="accent-brand-accent-strong"
                />
                {type === 'recorrente'
                  ? 'Recorrente'
                  : type === 'data_especifica'
                  ? 'Data específica'
                  : 'Bloqueio'}
              </label>
            ))}
          </div>
        </div>

        {draft.tipo === 'recorrente' && (
          <div>
            <label
              htmlFor="agenda-weekday"
              className="block text-sm font-semibold text-brand-text-primary mb-1.5"
            >
              Dia da semana *
            </label>
            <select
              id="agenda-weekday"
              value={draft.diaSemana}
              onChange={(event) => onUpdateDraft('diaSemana', Number(event.target.value))}
              disabled={formDisabled}
              className={inputClass}
            >
              {DAYS_OF_WEEK.map((day, index) => (
                <option key={day} value={index}>
                  {day}
                </option>
              ))}
            </select>
          </div>
        )}

        {(draft.tipo === 'data_especifica' || draft.tipo === 'bloqueio') && (
          <div>
            <label
              htmlFor="agenda-specific-date"
              className="block text-sm font-semibold text-brand-text-primary mb-1.5"
            >
              Data *
            </label>
            <input
              id="agenda-specific-date"
              type="date"
              value={draft.dataEspecifica}
              onChange={(event) => onUpdateDraft('dataEspecifica', event.target.value)}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="agenda-start"
              className="block text-sm font-semibold text-brand-text-primary mb-1.5"
            >
              Início *
            </label>
            <input
              id="agenda-start"
              type="time"
              value={draft.horaInicio}
              onChange={(event) => onUpdateDraft('horaInicio', event.target.value)}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="agenda-end"
              className="block text-sm font-semibold text-brand-text-primary mb-1.5"
            >
              Fim *
            </label>
            <input
              id="agenda-end"
              type="time"
              value={draft.horaFim}
              onChange={(event) => onUpdateDraft('horaFim', event.target.value)}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="agenda-duration"
              className="block text-xs font-semibold text-brand-text-primary mb-1.5"
            >
              Duração (min)
            </label>
            <input
              id="agenda-duration"
              type="number"
              min="1"
              value={draft.duracaoMinutos}
              onChange={(event) => onUpdateDraft('duracaoMinutos', Number(event.target.value))}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="agenda-interval"
              className="block text-xs font-semibold text-brand-text-primary mb-1.5"
            >
              Intervalo (min)
            </label>
            <input
              id="agenda-interval"
              type="number"
              min="0"
              value={draft.intervaloMinutos}
              onChange={(event) => onUpdateDraft('intervaloMinutos', Number(event.target.value))}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="agenda-capacity"
              className="block text-xs font-semibold text-brand-text-primary mb-1.5"
            >
              Vagas
            </label>
            <input
              id="agenda-capacity"
              type="number"
              min="1"
              value={draft.limiteVagas}
              onChange={(event) => onUpdateDraft('limiteVagas', Number(event.target.value))}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="agenda-valid-from"
              className="block text-sm font-semibold text-brand-text-primary mb-1.5"
            >
              Vigência inicial
            </label>
            <input
              id="agenda-valid-from"
              type="date"
              value={draft.vigenciaInicio}
              onChange={(event) => onUpdateDraft('vigenciaInicio', event.target.value)}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="agenda-valid-to"
              className="block text-sm font-semibold text-brand-text-primary mb-1.5"
            >
              Vigência final
            </label>
            <input
              id="agenda-valid-to"
              type="date"
              value={draft.vigenciaFim}
              onChange={(event) => onUpdateDraft('vigenciaFim', event.target.value)}
              disabled={formDisabled}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="agenda-location"
            className="block text-sm font-semibold text-brand-text-primary mb-1.5"
          >
            Local
          </label>
          <input
            id="agenda-location"
            value={draft.localAtendimento}
            onChange={(event) => onUpdateDraft('localAtendimento', event.target.value)}
            disabled={formDisabled}
            placeholder="Sala ou consultório"
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="agenda-notes"
            className="block text-sm font-semibold text-brand-text-primary mb-1.5"
          >
            Observações
          </label>
          <textarea
            id="agenda-notes"
            value={draft.observacoes}
            onChange={(event) => onUpdateDraft('observacoes', event.target.value)}
            disabled={formDisabled}
            rows={2}
            className={`${inputClass} resize-none`}
          />
        </div>

        <button
          type="submit"
          disabled={formDisabled || especialidades.length === 0 || profissionais.length === 0}
          aria-busy={isSubmitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-3 text-sm font-bold text-white hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60 transition-all"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="w-4 h-4" aria-hidden="true" />
          )}
          {isSubmitting ? 'Salvando...' : 'Criar regra'}
        </button>
      </form>
    </section>
  );
};