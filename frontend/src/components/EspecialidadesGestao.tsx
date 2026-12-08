/**
 * @file EspecialidadesGestao.tsx
 * @description Administração de especialidades e vínculos com profissionais.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Pencil, Plus, RefreshCw, Stethoscope, Users, X } from 'lucide-react';
import { apiService, BackendProfessional, BackendSpecialty } from '../services/api';
import { useSpecialties } from '../context/SpecialtiesContext';

export interface EspecialidadeItem extends BackendSpecialty {
  ativo: boolean;
  ordem_exibicao: number;
}

type FormState = {
  nome: string;
  areaAtuacao: string;
  descricaoPreparo: string;
  especialistaIds: number[];
};

const initialForm: FormState = {
  nome: '',
  areaAtuacao: 'Medicina',
  descricaoPreparo: '',
  especialistaIds: []
};

const mapBackendSpecialty = (item: BackendSpecialty): EspecialidadeItem => ({
  ...item,
  ativo: item.ativo ?? true,
  ordem_exibicao: item.ordem_exibicao ?? 1,
  especialistas: item.especialistas ?? []
});

export const EspecialidadesGestao: React.FC = () => {
  const {
    allSpecialties,
    isLoadingAll,
    errorAll,
    refreshSpecialties,
    createSpecialty,
    updateSpecialty,
  } = useSpecialties();
  const especialidades = allSpecialties.map(mapBackendSpecialty);
  const [profissionais, setProfissionais] = useState<BackendProfessional[]>([]);
  const [isLoadingProfissionais, setIsLoadingProfissionais] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const displayError = errorMessage || errorAll;

  const fetchEspecialidades = useCallback(async () => {
    setErrorMessage(null);
    await refreshSpecialties(true);
  }, [refreshSpecialties]);

  const fetchProfissionais = useCallback(async () => {
    setIsLoadingProfissionais(true);
    try {
      const data = await apiService.fetchAgendaProfessionals();
      setProfissionais(data);
    } catch {
      setErrorMessage('Não foi possível carregar as profissionais.');
    } finally {
      setIsLoadingProfissionais(false);
    }
  }, []);

  useEffect(() => {
    void fetchEspecialidades();
    void fetchProfissionais();
  }, [fetchEspecialidades, fetchProfissionais]);

  const closeModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const openCreate = () => {
    setSuccessMessage(null);
    setErrorMessage(null);
    setEditingId(null);
    setForm(initialForm);
    setIsModalOpen(true);
  };

  const openEdit = (item: EspecialidadeItem) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    setEditingId(item.id);
    setForm({
      nome: item.nome,
      areaAtuacao: item.area_atuacao,
      descricaoPreparo: item.descricao_preparo || '',
      especialistaIds: (item.especialistas || []).map((profissional) => profissional.id)
    });
    setIsModalOpen(true);
  };

  const toggleEspecialista = (id: number) => {
    setForm((current) => ({
      ...current,
      especialistaIds: current.especialistaIds.includes(id)
        ? current.especialistaIds.filter((item) => item !== id)
        : [...current.especialistaIds, id]
    }));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.nome.trim() || !form.areaAtuacao.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    const payload = {
      nome: form.nome.trim(),
      area_atuacao: form.areaAtuacao.trim(),
      descricao_preparo: form.descricaoPreparo.trim(),
      especialista_ids: form.especialistaIds,
      ...(editingId === null ? { ordem_exibicao: especialidades.length + 1 } : {})
    };

    try {
      if (editingId === null) {
        await createSpecialty(payload);
        setSuccessMessage('Especialidade cadastrada.');
      } else {
        await updateSpecialty(editingId, payload);
        setSuccessMessage('Especialidade atualizada.');
      }
      closeModal();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível salvar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: EspecialidadeItem) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await updateSpecialty(item.id, { ativo: !item.ativo });
      setSuccessMessage(item.ativo ? 'Especialidade desativada.' : 'Especialidade ativada.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível alterar o status.');
    }
  };

  return (
    <section className="space-y-5" aria-labelledby="especialidades-title">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-border bg-brand-bg-card p-6 shadow-sm md:flex-row md:items-center">
        <div>
          <h2 id="especialidades-title" className="flex items-center gap-2 text-lg font-extrabold text-brand-primary">
            <Stethoscope className="h-5 w-5 text-brand-text-accent" aria-hidden="true" />
            Especialidades
          </h2>
          <p className="mt-1 text-sm text-brand-text-secondary">
            Gerencie as especialidades e os profissionais vinculados.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchEspecialidades()}
            className="rounded-xl border border-brand-border bg-brand-bg-card p-2.5 text-brand-text-secondary hover:bg-brand-primary-light transition"
            aria-label="Atualizar"
          >
            <RefreshCw
              className={isLoadingAll ? 'h-4 w-4 animate-spin text-brand-text-accent' : 'h-4 w-4'}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-xl bg-brand-accent-strong px-4 py-2.5 text-xs font-bold text-brand-on-accent hover:bg-brand-accent-strong-hover transition"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova
          </button>
        </div>
      </div>

      <div aria-live="polite" className="space-y-3">
        {displayError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            {displayError}
          </div>
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {successMessage}
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-brand-border bg-brand-bg-card shadow-sm">
        <table className="w-full min-w-[780px] text-left text-sm text-brand-text-secondary">
          <thead className="border-b border-brand-border bg-brand-primary-light text-xs uppercase text-brand-text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3">Especialidade</th>
              <th scope="col" className="px-4 py-3">Área</th>
              <th scope="col" className="px-4 py-3">Profissionais</th>
              <th scope="col" className="px-4 py-3 text-center">Status</th>
              <th scope="col" className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {isLoadingAll ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-brand-text-secondary">
                  Carregando...
                </td>
              </tr>
            ) : especialidades.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-brand-text-secondary">
                  Nenhuma especialidade cadastrada.
                </td>
              </tr>
            ) : (
              especialidades.map((item) => (
                <tr key={item.id} className="hover:bg-brand-primary-light transition-colors">
                  <td className="px-4 py-4 font-bold text-brand-primary">{item.nome}</td>
                  <td className="px-4 py-4">{item.area_atuacao || '—'}</td>
                  <td className="px-4 py-4">
                    {item.especialistas?.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {item.especialistas.map((profissional) => (
                          <span
                            key={profissional.id}
                            className="rounded-full bg-brand-primary-light px-2.5 py-1 text-xs font-semibold text-brand-text-primary"
                          >
                            {profissional.nome}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-brand-text-secondary">—</span>
                    )}
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        item.ativo
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-brand-primary-light text-brand-text-secondary border border-brand-border'
                      }`}
                    >
                      {item.ativo ? 'Ativa' : 'Inativa'}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border px-2.5 py-1.5 text-xs font-bold text-brand-primary hover:bg-brand-primary-light transition"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(item)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                          item.ativo
                            ? 'border border-rose-200 text-rose-700 hover:bg-rose-50'
                            : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {item.ativo ? 'Desativar' : 'Ativar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-brand-bg-card p-6 shadow-xl border border-brand-border">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-text-accent">Cadastro</p>
                <h3 className="mt-1 text-lg font-extrabold text-brand-primary">
                  {editingId === null ? 'Nova especialidade' : 'Editar especialidade'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-brand-text-secondary hover:bg-brand-primary-light transition"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <label className="block text-sm font-semibold text-brand-text-primary">
                Nome *
                <input
                  required
                  value={form.nome}
                  onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-brand-border bg-brand-bg-page/60 px-3 py-2.5 text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
                />
              </label>
              <label className="block text-sm font-semibold text-brand-text-primary">
                Área de atuação *
                <select
                  value={form.areaAtuacao}
                  onChange={(event) => setForm((current) => ({ ...current, areaAtuacao: event.target.value }))}
                  className="mt-1 w-full rounded-xl border border-brand-border bg-brand-bg-card px-3 py-2.5 text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
                >
                  <option>Medicina</option>
                  <option>Enfermagem</option>
                  <option>Fisioterapia</option>
                  <option>Nutrição</option>
                  <option>Psicologia</option>
                  <option>Multidisciplinar</option>
                </select>
              </label>
              <fieldset className="rounded-xl border border-brand-border p-4">
                <legend className="flex items-center gap-2 px-1 text-sm font-bold text-brand-primary">
                  <Users className="h-4 w-4" aria-hidden="true" /> Profissionais vinculados
                </legend>
                <p className="mb-3 text-xs text-brand-text-secondary">
                  Selecione os profissionais que atendem esta especialidade.
                </p>
                {isLoadingProfissionais ? (
                  <p className="text-sm text-brand-text-secondary">Carregando...</p>
                ) : profissionais.length === 0 ? (
                  <p className="text-sm text-brand-text-secondary">Nenhum profissional cadastrado.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {profissionais.map((profissional) => (
                      <label
                        key={profissional.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-brand-border p-2.5 text-sm text-brand-text-primary hover:bg-brand-primary-light transition"
                      >
                        <input
                          type="checkbox"
                          checked={form.especialistaIds.includes(profissional.id)}
                          onChange={() => toggleEspecialista(profissional.id)}
                          className="h-4 w-4 accent-brand-accent-strong"
                        />
                        {profissional.nome}
                        <span className="text-xs text-brand-text-secondary">({profissional.perfil})</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
              <label className="block text-sm font-semibold text-brand-text-primary">
                Preparo
                <textarea
                  rows={3}
                  value={form.descricaoPreparo}
                  onChange={(event) => setForm((current) => ({ ...current, descricaoPreparo: event.target.value }))}
                  className="mt-1 w-full resize-none rounded-xl border border-brand-border bg-brand-bg-page/60 px-3 py-2.5 text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
                  placeholder="Orientações prévias, se necessário."
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-brand-border px-4 py-2 text-sm font-bold text-brand-text-secondary hover:bg-brand-primary-light transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !form.nome.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-60 hover:bg-brand-primary-hover transition"
                >
                  {isSubmitting && <Check className="h-4 w-4 animate-pulse" aria-hidden="true" />}
                  {isSubmitting ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export default EspecialidadesGestao;