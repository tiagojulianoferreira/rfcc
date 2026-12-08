// src/components/modals/DossiePacienteModal/tabs/AtendimentoTab.tsx

import React from 'react';
import { Save, Calendar, AlertTriangle, FileText } from 'lucide-react';
import { UserRegistration } from '../../../../types';
import { CadastralFormData } from '../../../PatientCadastralForm';
import { TemplateProntuarioItem, HistoricoItem, ProcedimentoItem } from '../types';
import { BackendAgendamento } from '../../../../services/api';
import { FormularioDinamico } from '../components/FormularioDinamico';
import { ProcedimentosSelector } from '../components/ProcedimentosSelector';
import { Timeline } from '../components/Timeline';
import { maskPhone } from '../../../../utils/masks';

interface AtendimentoTabProps {
  paciente: UserRegistration;
  isSubmitting: boolean;
  isLoading: boolean;
  descricaoClinica: string;
  setDescricaoClinica: (value: string) => void;
  procedimentosDisponiveis: ProcedimentoItem[];
  procedimentosSelecionados: number[];
  setProcedimentosSelecionados: (ids: number[]) => void;
  templates: TemplateProntuarioItem[];
  selectedTemplateId: number | null;
  setSelectedTemplateId: (id: number) => void;
  currentTemplate: TemplateProntuarioItem | null;
  dadosDinamicos: Record<string, unknown>;
  handleDynamicFieldChange: (fieldId: string, value: unknown) => void;
  pacienteOncologico: boolean;
  setPacienteOncologico: (value: boolean) => void;
  dataAtendimento: string;
  setDataAtendimento: (value: string) => void;
  dataNascimentoForm: string;
  setDataNascimentoForm: (value: string) => void;
  cadastralData: CadastralFormData;
  setCadastralData: (data: CadastralFormData) => void;
  historicoProntuario: HistoricoItem[];
  agendamentosPaciente: BackendAgendamento[];
  handleSalvarProntuario: (e: React.FormEvent) => Promise<void>;
}

export const AtendimentoTab: React.FC<AtendimentoTabProps> = ({
  paciente,
  isSubmitting,
  isLoading,
  descricaoClinica,
  setDescricaoClinica,
  procedimentosDisponiveis,
  procedimentosSelecionados,
  setProcedimentosSelecionados,
  templates,
  selectedTemplateId,
  setSelectedTemplateId,
  currentTemplate,
  dadosDinamicos,
  handleDynamicFieldChange,
  pacienteOncologico,
  setPacienteOncologico,
  dataAtendimento,
  setDataAtendimento,
  dataNascimentoForm,
  setDataNascimentoForm,
  cadastralData,
  setCadastralData,
  historicoProntuario,
  agendamentosPaciente,
  handleSalvarProntuario,
}) => {
  const toggleProcedimento = (id: number) => {
    setProcedimentosSelecionados(
      procedimentosSelecionados.includes(id)
        ? procedimentosSelecionados.filter((pId) => pId !== id)
        : [...procedimentosSelecionados, id]
    );
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSalvarProntuario}
        className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 shadow-sm space-y-6"
      >
        <div className="space-y-4 bg-brand-primary-light p-5 rounded-2xl border border-brand-border">
          <div>
            <label className="text-xs font-black text-brand-text-primary uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-brand-text-accent" aria-hidden="true" /> Modelo do formulário
            </label>
            <select
              value={selectedTemplateId || ''}
              onChange={(e) => setSelectedTemplateId(Number(e.target.value))}
              className="w-full bg-brand-bg-card p-3.5 text-sm font-bold text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none transition shadow-sm"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.titulo} ({t.categoria})
                </option>
              ))}
            </select>
          </div>

          <FormularioDinamico
            template={currentTemplate}
            values={dadosDinamicos}
            onChange={handleDynamicFieldChange}
          />
        </div>

        {paciente.isPartial && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
            <p className="text-xs font-bold text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Conclusão do cadastro necessária
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-brand-text-primary block mb-1">
                  Data de nascimento <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={dataNascimentoForm}
                  onChange={(e) => setDataNascimentoForm(e.target.value)}
                  className="w-full bg-brand-bg-card p-3 text-sm text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none transition"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-brand-text-primary block mb-1">
                  Telefone / WhatsApp
                </label>
                <input
                  type="text"
                  value={cadastralData.telefone}
                  onChange={(e) =>
                    setCadastralData({ ...cadastralData, telefone: maskPhone(e.target.value) })
                  }
                  className="w-full bg-brand-bg-card p-3 text-sm text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none transition"
                />
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-black text-brand-text-primary uppercase tracking-wider block">
            Procedimentos realizados hoje
          </label>
          <ProcedimentosSelector
            procedimentos={procedimentosDisponiveis}
            selecionados={procedimentosSelecionados}
            onToggle={toggleProcedimento}
            disabled={isSubmitting}
          />
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-brand-border">
          <div>
            <label className="block text-sm font-semibold text-brand-text-primary">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
                Data do atendimento *
              </span>
            </label>
            <input
              type="date"
              required
              value={dataAtendimento}
              onChange={(e) => setDataAtendimento(e.target.value)}
              className="mt-1 w-full rounded-xl border border-brand-border bg-brand-bg-card px-3 py-2.5 text-sm text-brand-text-primary focus:border-brand-accent-strong focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/20 transition"
            />
            <p className="text-xs text-brand-text-secondary mt-0.5">
              Obrigatório para prestação de contas ao SUS
            </p>
          </div>
          <div className="flex items-center">
            <label className="flex items-center gap-3 text-sm font-semibold text-brand-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={pacienteOncologico}
                onChange={(e) => setPacienteOncologico(e.target.checked)}
                className="accent-brand-accent-strong w-5 h-5 rounded"
              />
              <span>Paciente oncológico</span>
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-black text-brand-text-primary uppercase tracking-wider block">
            Observações / evolução{' '}
            <span className="text-brand-text-secondary font-semibold">(opcional)</span>
          </label>
          <textarea
            rows={4}
            value={descricaoClinica}
            onChange={(e) => setDescricaoClinica(e.target.value)}
            placeholder="Registre observações, orientações ou condutas adotadas..."
            className="w-full bg-brand-bg-card p-4 text-sm text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none leading-relaxed shadow-sm transition"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-3.5 bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold uppercase rounded-xl cursor-pointer flex items-center gap-2 shadow-md hover:shadow-lg transition-all disabled:opacity-50"
          >
            <Save className="w-5 h-5" aria-hidden="true" />
            {isSubmitting ? 'Salvando...' : 'Salvar atendimento'}
          </button>
        </div>
      </form>

      <Timeline
        historicoProntuario={historicoProntuario}
        agendamentosPaciente={agendamentosPaciente}
        isLoading={isLoading}
      />
    </div>
  );
};