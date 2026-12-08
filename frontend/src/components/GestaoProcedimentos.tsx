/**
 * @file GestaoProcedimentos.tsx
 * @description Gestão de procedimentos e exames.
 */

import React, { useState, useEffect } from 'react';
import { Plus, Edit2, CheckCircle, XCircle, Settings, RefreshCw, AlertCircle } from 'lucide-react';
import { apiService, BackendProcedimento } from '../services/api';

export const GestaoProcedimentos = () => {
  const [procedimentos, setProcedimentos] = useState<BackendProcedimento[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    nome: '',
    categoria: 'Exame',
    ordem_exibicao: 1,
    ativo: true
  });

  const fetchProcedimentos = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await apiService.fetchProcedimentos(true);
      setProcedimentos(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao conectar com o servidor.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchProcedimentos();
  }, []);

  const handleOpenCreateModal = () => {
    setEditingId(null);
    setFormData({
      nome: '',
      categoria: 'Exame',
      ordem_exibicao: procedimentos.length + 1,
      ativo: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (proc: BackendProcedimento) => {
    setEditingId(proc.id);
    setFormData({
      nome: proc.nome,
      categoria: proc.categoria,
      ordem_exibicao: proc.ordem_exibicao || 1,
      ativo: proc.ativo ?? true
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const result = editingId
        ? await apiService.updateProcedimento(editingId, formData)
        : await apiService.createProcedimento(formData);

      if (!result.success) {
        throw new Error(result.error || 'Erro ao salvar.');
      }
      setIsModalOpen(false);
      await fetchProcedimentos();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao processar.';
      alert(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (proc: BackendProcedimento) => {
    try {
      const result = await apiService.updateProcedimento(proc.id, { ativo: !proc.ativo });
      if (!result.success) {
        throw new Error(result.error || 'Erro ao alterar status.');
      }
      await fetchProcedimentos();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível alterar o status.';
      alert(message);
    }
  };

  return (
    <div className="bg-brand-bg-card rounded-2xl shadow-sm border border-brand-border overflow-hidden">

      <div className="border-b border-brand-border p-6 bg-brand-primary-light flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-brand-primary flex items-center gap-2">
            <Settings className="w-5 h-5 text-brand-text-accent" aria-hidden="true" />
            Procedimentos
          </h2>
          <p className="text-sm text-brand-text-secondary mt-1">
            Gerencie os tipos de procedimentos e exames.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchProcedimentos}
            className="p-2.5 text-brand-text-secondary hover:text-brand-primary bg-brand-bg-card border border-brand-border rounded-xl hover:bg-brand-primary-light transition cursor-pointer"
            title="Atualizar"
            aria-label="Atualizar"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-text-accent' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Novo
          </button>
        </div>
      </div>

      <div className="p-6">
        {errorMessage && (
          <div className="p-4 mb-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full text-sm text-left text-brand-text-secondary">
            <thead className="text-xs font-bold text-brand-text-secondary uppercase bg-brand-primary-light border-b border-brand-border">
              <tr>
                <th className="px-6 py-3.5">Ordem</th>
                <th className="px-6 py-3.5">Procedimento</th>
                <th className="px-6 py-3.5">Categoria</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-brand-text-secondary">
                    Carregando...
                  </td>
                </tr>
              ) : procedimentos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-brand-text-secondary">
                    Nenhum procedimento cadastrado.
                  </td>
                </tr>
              ) : (
                procedimentos.map((proc) => (
                  <tr key={proc.id} className="hover:bg-brand-primary-light transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-brand-text-secondary">
                      {proc.ordem_exibicao ?? 1}
                    </td>
                    <td className="px-6 py-4 font-bold text-brand-primary">{proc.nome}</td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 bg-brand-primary-light text-brand-text-secondary rounded-md text-xs font-medium">
                        {proc.categoria}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleToggleStatus(proc)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition border ${
                          proc.ativo
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-brand-primary-light text-brand-text-secondary border-brand-border'
                        }`}
                      >
                        {proc.ativo ? (
                          <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {proc.ativo ? 'Ativo' : 'Inativo'}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleOpenEditModal(proc)}
                        className="p-2 text-brand-text-secondary hover:text-brand-primary hover:bg-brand-primary-light rounded-lg transition cursor-pointer"
                        title="Editar"
                        aria-label="Editar"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-brand-bg-card rounded-2xl border border-brand-border shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-brand-primary mb-4">
              {editingId ? 'Editar procedimento' : 'Novo procedimento'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-brand-text-primary uppercase mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-sm bg-brand-bg-page/60 text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
                  placeholder="Ex: Papanicolau"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-brand-text-primary uppercase mb-1">Categoria *</label>
                  <select
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-sm bg-brand-bg-card text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
                  >
                    <option value="Exame">Exame</option>
                    <option value="Atendimento">Atendimento</option>
                    <option value="Triagem">Triagem</option>
                    <option value="Grupo">Grupo</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-brand-text-primary uppercase mb-1">Ordem</label>
                  <input
                    type="number"
                    value={formData.ordem_exibicao}
                    onChange={(e) => setFormData({ ...formData, ordem_exibicao: parseInt(e.target.value) || 1 })}
                    className="w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-sm bg-brand-bg-page/60 text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="ativo"
                  checked={formData.ativo}
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  className="accent-brand-accent-strong w-4 h-4 rounded cursor-pointer"
                />
                <label htmlFor="ativo" className="text-sm font-medium text-brand-text-primary cursor-pointer">
                  Ativo no sistema
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-brand-border">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-brand-border text-brand-text-secondary hover:bg-brand-primary-light rounded-xl text-xs font-bold uppercase transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent rounded-xl text-xs font-bold uppercase transition disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {isSaving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GestaoProcedimentos;