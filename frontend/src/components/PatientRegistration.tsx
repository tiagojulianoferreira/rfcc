// src/components/PatientRegistration.tsx

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @file PatientRegistration.tsx
 * @description Módulo de gestão de pacientes cadastradas.
 *
 * Tokens visuais aplicados:
 * - bg-brand-bg-page, bg-brand-bg-card, border-brand-border
 * - text-brand-text-primary, text-brand-text-secondary
 * - text-brand-text-accent e bg-brand-accent-strong (contraste AA)
 * - bg-brand-primary para identidade institucional
 */

import React, { useEffect, useRef, useState } from 'react';
import { UserRegistration, RFCCUser } from '../types';
import {
  UserPlus, Search, RefreshCw, Eye, AlertTriangle, CheckCircle2, X,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiService } from '../services/api';
import { Alert, EmptyState } from './ui/FeedbackStates';
import { usePatients } from '../context/PatientsContext';
import type { DossierTab } from './modals/DossiePacienteModal/types';

interface PatientRegistrationProps {
  currentUser: RFCCUser;
  registrations: UserRegistration[];
  appointments?: unknown[];
  onAddRegistration: (reg: UserRegistration) => void;
  onUpdateRegistration: (reg: UserRegistration) => void;
  onDeleteRegistration: (id: string) => void;
  onOpenDossie: (
    paciente: UserRegistration,
    tab?: DossierTab,
    agendamentoId?: number | null
  ) => void;
}

/** Mínimo de caracteres para acionar a busca server-side. */
const MIN_QUERY_LENGTH = 3;

export const PatientRegistration: React.FC<PatientRegistrationProps> = ({
  onOpenDossie
}) => {
  const {
    patients,
    pagination,
    isLoading: isLoadingList,
    error: patientsError,
    refreshPatients,
    loadPatientsPage,
  } = usePatients();
  const [activeView, setActiveView] = useState<'list' | 'form'>('list');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: '', cpf: '', birthDate: '', phone: '', email: '',
    cns: '', street: '', number: '', neighborhood: '',
    city: 'Tubarão', state: 'SC', zipCode: '', notes: '',
    isPartialForm: false
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setFormData(prev => ({ ...prev, [name]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const backendPayload = {
      nome: formData.fullName,
      cpf: formData.cpf,
      data_nascimento: formData.birthDate || null,
      telefone: formData.phone,
      cns: formData.cns,
      rua: formData.street,
      numero: formData.number,
      bairro: formData.neighborhood,
      cidade: formData.city,
      estado: formData.state,
      cep: formData.zipCode,
      diagnostico: formData.notes,
      cadastro_parcial: formData.isPartialForm
    };

    try {
      const result = editingId
        ? await apiService.updatePatient(editingId, backendPayload)
        : await apiService.createPatient(backendPayload);

      if (result.success && result.patient) {
        await refreshPatients();
        setActiveView('list');
        setEditingId(null);
      } else {
        alert(result.error || "Erro ao salvar cadastro.");
      }
    } catch {
      alert("Erro de conexão com o servidor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const skipInitialSearch = useRef(true);

  useEffect(() => {
    if (skipInitialSearch.current) {
      skipInitialSearch.current = false;
      return;
    }

    const trimmed = searchQuery.trim();
    // Abaixo do mínimo, recarrega a lista completa em vez de buscar por prefixos curtos.
    const queryToSend = trimmed.length >= MIN_QUERY_LENGTH ? trimmed : '';

    const timeout = window.setTimeout(() => {
      void loadPatientsPage(1, queryToSend);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [loadPatientsPage, searchQuery]);

  const clearSearch = () => {
    setSearchQuery('');
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-8 h-full flex flex-col space-y-8 font-sans">

      <div className="bg-brand-bg-card p-8 rounded-2xl border border-brand-border shadow-sm flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6 shrink-0">
        <div>
          <h2 className="text-3xl font-black text-brand-primary tracking-tight">Pacientes</h2>
          <p className="text-base text-brand-text-secondary mt-2">Consulte e gerencie as fichas cadastrais</p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <button
            onClick={() => { setEditingId(null); setActiveView('list'); }}
            className={`px-6 py-3.5 text-sm font-bold uppercase tracking-wider rounded-xl transition cursor-pointer shadow-sm ${
              activeView === 'list'
                ? 'bg-brand-primary text-white border border-brand-primary'
                : 'bg-brand-bg-card text-brand-text-secondary border border-brand-border hover:bg-brand-primary-light'
            }`}
          >
            Listar
          </button>

          <button
            onClick={() => {
              setEditingId(null);
              setFormData({
                fullName: '', cpf: '', birthDate: '', phone: '', email: '',
                cns: '', street: '', number: '', neighborhood: '',
                city: 'Tubarão', state: 'SC', zipCode: '', notes: '', isPartialForm: true
              });
              setActiveView('form');
            }}
            className="px-6 py-3.5 text-sm font-bold uppercase tracking-wider rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent flex items-center gap-2 shadow-sm cursor-pointer transition"
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" />
            <span>Nova paciente</span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeView === 'list' ? (
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6 flex-1 flex flex-col"
          >
            {patientsError && (
              <Alert
                variant="error"
                title="Lista de pacientes indisponível"
                onRetry={refreshPatients}
              >
                {patientsError}. Os dados exibidos não foram atualizados.
              </Alert>
            )}

            <div className="flex items-center gap-4 shrink-0 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-text-secondary" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou CPF..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-14 pr-12 py-3.5 bg-brand-bg-card text-base text-brand-text-primary rounded-xl border border-brand-border outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong shadow-sm transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={clearSearch}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-brand-text-secondary hover:text-brand-text-primary transition-colors cursor-pointer"
                    aria-label="Limpar busca"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {searchQuery && (
                  <span className="text-sm text-brand-text-secondary whitespace-nowrap">
                    {pagination.total} resultado(s)
                  </span>
                )}
                <button
                  onClick={() => { void refreshPatients(); }}
                  className="p-3.5 border border-brand-border bg-brand-bg-card rounded-xl text-brand-text-secondary hover:text-brand-primary hover:border-brand-primary hover:bg-brand-primary-light transition-colors shadow-sm cursor-pointer"
                  title="Atualizar lista"
                  aria-label="Atualizar lista"
                >
                  <RefreshCw
                    className={`w-5 h-5 ${isLoadingList ? 'animate-spin text-brand-text-accent' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            <div className="bg-brand-bg-card rounded-2xl border border-brand-border overflow-hidden shadow-sm flex-1 flex flex-col">
              <div className="overflow-x-auto flex-1 custom-scrollbar">
                <table className="min-w-full divide-y divide-brand-border">
                  <thead className="bg-brand-primary-light sticky top-0 z-10 backdrop-blur-sm">
                    <tr>
                      <th scope="col" className="px-8 py-5 text-left text-sm font-bold text-brand-text-secondary uppercase tracking-wider w-2/5">
                        Paciente / CPF
                      </th>
                      <th scope="col" className="px-8 py-5 text-left text-sm font-bold text-brand-text-secondary uppercase tracking-wider w-1/5">
                        Contato
                      </th>
                      <th scope="col" className="px-8 py-5 text-left text-sm font-bold text-brand-text-secondary uppercase tracking-wider w-1/5">
                        Status
                      </th>
                      <th scope="col" className="px-8 py-5 text-right text-sm font-bold text-brand-text-secondary uppercase tracking-wider w-1/5">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-brand-bg-card divide-y divide-brand-border">
                    {isLoadingList ? (
                      <tr>
                        <td colSpan={4} className="px-8 py-16 text-center">
                          <div className="flex items-center justify-center gap-2 text-brand-text-secondary">
                            <RefreshCw className="w-5 h-5 animate-spin text-brand-text-accent" aria-hidden="true" />
                            <span>Carregando pacientes...</span>
                          </div>
                        </td>
                      </tr>
                    ) : patients.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-8 py-16">
                          <EmptyState
                            title={searchQuery ? "Nenhuma paciente encontrada" : "Nenhuma paciente cadastrada"}
                            description={searchQuery
                              ? "Tente buscar por outro nome ou CPF"
                              : "Cadastre a primeira paciente usando o botão 'Nova paciente'"
                            }
                            icon={searchQuery ? <Search className="w-10 h-10" /> : <UserPlus className="w-10 h-10" />}
                          />
                        </td>
                      </tr>
                    ) : (
                      patients.map((reg) => (
                        <tr key={reg.id} className="hover:bg-brand-primary-light transition-colors group">
                          <td className="px-8 py-5 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="text-base font-bold text-brand-text-primary group-hover:text-brand-primary transition-colors">
                                {reg.name}
                              </span>
                              <span className="text-sm text-brand-text-secondary mt-1 font-mono">{reg.cpf}</span>
                            </div>
                          </td>
                          <td className="px-8 py-5 whitespace-nowrap">
                            <span className="text-base text-brand-text-secondary font-medium font-mono">{reg.phone}</span>
                          </td>
                          <td className="px-8 py-5 whitespace-nowrap">
                            {reg.isPartial ? (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Pré-cadastro
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Completa
                              </span>
                            )}
                          </td>
                          <td className="px-8 py-5 whitespace-nowrap text-right">
                            <button
                              onClick={() => onOpenDossie(reg, 'cadastral')}
                              className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-sm font-medium rounded-xl transition-colors shadow-sm cursor-pointer ml-auto"
                              title="Abrir ficha"
                            >
                              <Eye className="w-5 h-5" aria-hidden="true" /> Ver ficha
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-brand-border px-6 py-4">
                <span className="text-sm text-brand-text-secondary" aria-live="polite">
                  {pagination.total === 0
                    ? 'Nenhum resultado'
                    : `Página ${pagination.page} de ${Math.max(pagination.pages, 1)} · ${pagination.total} paciente(s)`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadPatientsPage(pagination.page - 1, searchQuery)}
                    disabled={!pagination.hasPrevious || isLoadingList}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-border px-3 py-2 text-sm font-medium text-brand-text-secondary hover:bg-brand-primary-light disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Página anterior"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadPatientsPage(pagination.page + 1, searchQuery)}
                    disabled={!pagination.hasNext || isLoadingList}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-border px-3 py-2 text-sm font-medium text-brand-text-secondary hover:bg-brand-primary-light disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Próxima página"
                  >
                    Próxima
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-brand-bg-card rounded-2xl border border-brand-border shadow-sm p-10 space-y-8 max-w-5xl mx-auto w-full"
          >
            <form onSubmit={handleSubmit} className="space-y-8">
              <h3 className="text-xl font-bold text-brand-primary border-b border-brand-border pb-4 flex items-center gap-3">
                <UserPlus className="w-6 h-6 text-brand-text-accent" aria-hidden="true" />
                {editingId ? 'Editar paciente' : 'Nova paciente'}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-brand-text-primary mb-2">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    name="fullName"
                    required
                    value={formData.fullName}
                    onChange={handleInputChange}
                    className="w-full px-5 py-3.5 bg-brand-bg-card text-base text-brand-text-primary rounded-xl border border-brand-border outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong transition"
                    placeholder="Ex: Maria da Silva"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-brand-text-primary mb-2">
                    CPF *
                  </label>
                  <input
                    type="text"
                    name="cpf"
                    required
                    disabled={!!editingId}
                    value={formData.cpf}
                    onChange={handleInputChange}
                    className="w-full px-5 py-3.5 bg-brand-bg-card text-base font-mono text-brand-text-primary rounded-xl border border-brand-border outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong disabled:opacity-60 disabled:bg-brand-primary-light transition"
                    placeholder="000.000.000-00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-brand-text-primary mb-2">
                    Telefone *
                  </label>
                  <input
                    type="text"
                    name="phone"
                    required
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full px-5 py-3.5 bg-brand-bg-card text-base font-mono text-brand-text-primary rounded-xl border border-brand-border outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong transition"
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-4 pt-8 border-t border-brand-border">
                <button
                  type="button"
                  onClick={() => setActiveView('list')}
                  className="px-6 py-3 border border-brand-border text-brand-text-secondary hover:bg-brand-primary-light rounded-xl text-sm font-bold uppercase transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-8 py-3 bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent rounded-xl text-sm font-bold uppercase shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Salvando...' : editingId ? 'Atualizar' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PatientRegistration;