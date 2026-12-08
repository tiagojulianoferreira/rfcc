// src/components/features/AgendaGestao/index.tsx

/**
 * Gestão administrativa de agendas.
 * Permite configurar regras de disponibilidade para agendamentos.
 */

import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import {
  BackendAgendaRule,
  BackendProfessional,
  BackendSpecialty,
  apiService,
} from '../../../services/api';
import { PageHeader } from '../../ui/PageHeader';
import { Alert } from '../../ui/FeedbackStates';
import { useSpecialties } from '../../../context/SpecialtiesContext';
import { AgendaForm } from './AgendaForm';
import { AgendaList } from './AgendaList';
import { AgendaRuleDraft, AgendaRuleStatusFilter } from './types';
import { initialDraft } from './constants';
import {
  demoSpecialty,
  demoProfessional,
  demoRules,
  demoDelay,
} from './demo/agendaDemoData';
import { toDraftPayload, validateDraft } from './utils';

export interface AgendaGestaoProps {
  demoMode?: boolean;
}

export const AgendaGestao: React.FC<AgendaGestaoProps> = ({ demoMode = false }) => {
  const [especialidades, setEspecialidades] = useState<BackendSpecialty[]>([]);
  const [profissionais, setProfissionais] = useState<BackendProfessional[]>([]);
  const [rules, setRules] = useState<BackendAgendaRule[]>([]);
  const [draft, setDraft] = useState<AgendaRuleDraft>(initialDraft);
  const [filterStatus, setFilterStatus] = useState<AgendaRuleStatusFilter>('all');
  const [filterSpecialty, setFilterSpecialty] = useState('all');
  const [loadingEspecialidades, setLoadingEspecialidades] = useState(true);
  const [loadingProfissionais, setLoadingProfissionais] = useState(false);
  const [loadingRules, setLoadingRules] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingRuleId, setUpdatingRuleId] = useState<number | null>(null);
  const [errorEspecialidades, setErrorEspecialidades] = useState<string | null>(null);
  const [errorProfissionais, setErrorProfissionais] = useState<string | null>(null);
  const [errorRules, setErrorRules] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    specialties,
    isLoading: specialtiesLoading,
    error: specialtiesError,
    refreshSpecialties,
  } = useSpecialties();

  useEffect(() => {
    const data = demoMode ? [demoSpecialty] : specialties;
    setEspecialidades(data);
    setLoadingEspecialidades(demoMode ? false : specialtiesLoading);
    setErrorEspecialidades(demoMode ? null : specialtiesError);
    setDraft((current) => ({
      ...current,
      especialidadeId: current.especialidadeId || data[0]?.id || 0,
    }));
  }, [demoMode, specialties, specialtiesLoading, specialtiesError]);

  useEffect(() => {
    let active = true;

    const loadProfessionals = async () => {
      if (!demoMode && draft.tipo !== 'bloqueio' && !draft.especialidadeId) {
        setProfissionais([]);
        return;
      }

      setLoadingProfissionais(true);
      setErrorProfissionais(null);
      try {
        const data = demoMode
          ? [demoProfessional]
          : await apiService.fetchAgendaProfessionals(draft.especialidadeId || undefined);
        if (!active) return;
        setProfissionais(data);
        setDraft((current) => ({
          ...current,
          profissionalId: data.some((item) => item.id === current.profissionalId)
            ? current.profissionalId
            : data[0]?.id || 0,
        }));
      } catch (error) {
        if (active) {
          setProfissionais([]);
          setErrorProfissionais(
            error instanceof Error ? error.message : 'Não foi possível carregar os profissionais.',
          );
        }
      } finally {
        if (active) setLoadingProfissionais(false);
      }
    };

    void loadProfessionals();
    return () => {
      active = false;
    };
  }, [demoMode, draft.especialidadeId, draft.tipo]);

  useEffect(() => {
    let active = true;

    const loadRules = async () => {
      setLoadingRules(true);
      setErrorRules(null);
      try {
        const data = demoMode ? demoRules : await apiService.fetchAgendaRules();
        if (active) setRules(data);
      } catch (error) {
        if (active) {
          setRules([]);
          setErrorRules(
            error instanceof Error ? error.message : 'Não foi possível carregar as regras de agenda.',
          );
        }
      } finally {
        if (active) setLoadingRules(false);
      }
    };

    void loadRules();
    return () => {
      active = false;
    };
  }, [demoMode]);

  const filteredRules = useMemo(
    () =>
      rules.filter((rule) => {
        const matchesStatus =
          filterStatus === 'all' || (filterStatus === 'active' ? rule.ativo : !rule.ativo);
        const matchesSpecialty =
          filterSpecialty === 'all' || String(rule.especialidade_id) === filterSpecialty;
        return matchesStatus && matchesSpecialty;
      }),
    [filterSpecialty, filterStatus, rules],
  );

  const updateDraft = <K extends keyof AgendaRuleDraft>(field: K, value: AgendaRuleDraft[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setFormError(null);
    setFeedback(null);
  };

  const resetDraft = () => {
    setDraft({
      ...initialDraft,
      especialidadeId: especialidades[0]?.id || 0,
      profissionalId: profissionais[0]?.id || 0,
    });
  };

  const reloadData = async () => {
    setIsRefreshing(true);
    try {
      const [profissionaisData, rulesData] = await Promise.all([
        apiService.fetchAgendaProfessionals(),
        apiService.fetchAgendaRules(),
      ]);
      setProfissionais(profissionaisData);
      setRules(rulesData);
      await refreshSpecialties(false);
      setFeedback('Dados atualizados.');
      setTimeout(() => setFeedback(null), 3000);
    } catch (error) {
      setErrorRules(error instanceof Error ? error.message : 'Erro ao recarregar dados.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationError = validateDraft(draft);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setFeedback(null);
    try {
      const payload = toDraftPayload(draft);
      if (demoMode) {
        await demoDelay(350);
        const professional =
          profissionais.find((item) => item.id === draft.profissionalId) || demoProfessional;
        const specialty = especialidades.find((item) => item.id === draft.especialidadeId) || null;
        const demoRule: BackendAgendaRule = {
          id: Date.now(),
          especialidade_id: payload.especialidade_id,
          especialidade: specialty,
          profissional_id: professional.id,
          profissional: { id: professional.id, nome: professional.nome, perfil: professional.perfil },
          tipo: payload.tipo,
          dia_semana: payload.dia_semana ?? null,
          data_especifica: payload.data_especifica ?? null,
          hora_inicio: payload.hora_inicio,
          hora_fim: payload.hora_fim,
          duracao_minutos: payload.duracao_minutos,
          intervalo_minutos: payload.intervalo_minutos,
          limite_vagas: payload.limite_vagas,
          vigencia_inicio: payload.vigencia_inicio ?? null,
          vigencia_fim: payload.vigencia_fim ?? null,
          local_atendimento: payload.local_atendimento ?? null,
          observacoes: payload.observacoes ?? null,
          ativo: true,
          criado_por_id: null,
          criado_em: new Date().toISOString(),
          atualizado_em: null,
        };
        setRules((current) => [demoRule, ...current]);
      } else {
        const result = await apiService.createAgendaRule(payload);
        if (!result.success || !result.data) {
          setFormError(result.error || 'Não foi possível criar a regra.');
          return;
        }
        setRules((current) => [result.data!, ...current]);
      }
      setFeedback(demoMode ? 'Regra criada no modo demonstração.' : 'Regra criada com sucesso.');
      resetDraft();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Não foi possível criar a regra.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleRule = async (rule: BackendAgendaRule) => {
    if (updatingRuleId !== null) return;
    setUpdatingRuleId(rule.id);
    setFeedback(null);
    try {
      if (demoMode) {
        await demoDelay(250);
        setRules((current) =>
          current.map((item) => (item.id === rule.id ? { ...item, ativo: !item.ativo } : item)),
        );
      } else {
        const result = await apiService.toggleAgendaRule(rule.id, !rule.ativo);
        if (!result.success || !result.data) {
          setErrorRules(result.error || 'Não foi possível atualizar o status.');
          return;
        }
        setRules((current) => current.map((item) => (item.id === rule.id ? result.data! : item)));
      }
      setFeedback(demoMode ? 'Status atualizado.' : 'Status da regra atualizado.');
    } catch (error) {
      setErrorRules(error instanceof Error ? error.message : 'Não foi possível atualizar o status.');
    } finally {
      setUpdatingRuleId(null);
    }
  };

  const formDisabled = loadingEspecialidades || loadingProfissionais || isSubmitting;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 bg-brand-bg-page min-h-full">
      <PageHeader
        title="Gestão de agendas"
        description="Configure disponibilidade por especialidade, profissional e período."
        actions={
          <div className="flex items-center gap-3">
            {demoMode && (
              <span className="text-xs bg-amber-100 text-amber-800 px-3 py-1.5 rounded-full font-medium border border-amber-200">
                Modo demonstração
              </span>
            )}
            <button
              type="button"
              onClick={reloadData}
              disabled={isRefreshing}
              className="p-2.5 text-brand-text-secondary hover:text-brand-primary bg-brand-bg-card border border-brand-border rounded-xl hover:bg-brand-primary-light transition cursor-pointer disabled:opacity-50"
              title="Recarregar"
              aria-label="Recarregar"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-brand-text-accent' : ''}`}
                aria-hidden="true"
              />
            </button>
            <CalendarClock className="w-8 h-8 text-brand-text-accent" aria-hidden="true" />
          </div>
        }
      />

      <div className="space-y-3 mb-6">
        {feedback && <Alert variant="success" title="Sucesso">{feedback}</Alert>}
        {errorEspecialidades && <Alert variant="error" title="Erro">{errorEspecialidades}</Alert>}
        {errorRules && <Alert variant="error" title="Erro">{errorRules}</Alert>}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-6 items-start">
        <AgendaForm
          draft={draft}
          especialidades={especialidades}
          profissionais={profissionais}
          loadingEspecialidades={loadingEspecialidades}
          loadingProfissionais={loadingProfissionais}
          isSubmitting={isSubmitting}
          formDisabled={formDisabled}
          formError={formError}
          onUpdateDraft={updateDraft}
          onSubmit={handleSubmit}
          onReset={resetDraft}
        />

        <AgendaList
          rules={rules}
          filteredRules={filteredRules}
          isLoading={loadingRules}
          filterStatus={filterStatus}
          filterSpecialty={filterSpecialty}
          especialidades={especialidades}
          updatingRuleId={updatingRuleId}
          onStatusChange={setFilterStatus}
          onSpecialtyChange={setFilterSpecialty}
          onToggleRule={handleToggleRule}
        />
      </div>
    </main>
  );
};

export default AgendaGestao;