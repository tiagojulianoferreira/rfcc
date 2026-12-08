// src/components/PatientCadastralForm.tsx

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { User, Phone, MapPin, Users, Palette } from 'lucide-react';
import { maskCEP, maskPhone, fetchCepAddress } from '../utils/masks';

export interface CadastralFormData {
  nome: string;
  cpf: string;
  telefone: string;
  cns: string;
  rua: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  dataNascimento?: string;
  sexo: 'Feminino' | 'Masculino' | 'Outro';
  raca_cor: 'Branca' | 'Preta' | 'Parda' | 'Amarela' | 'Indígena' | 'Não Declarada';
}

interface PatientCadastralFormProps {
  formData: CadastralFormData;
  onChange: (data: CadastralFormData) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting?: boolean;
  onShowToast?: (message: string, type: 'success' | 'error') => void;
  submitButtonText?: string;
  disableCpf?: boolean;
}

export const PatientCadastralForm: React.FC<PatientCadastralFormProps> = ({
  formData,
  onChange,
  onSubmit,
  isSubmitting = false,
  onShowToast,
  submitButtonText = "Atualizar",
  disableCpf = true
}) => {
  const handleCepBlur = async () => {
    const addressData = await fetchCepAddress(formData.cep);
    if (addressData) {
      onChange({
        ...formData,
        rua: addressData.rua || formData.rua,
        bairro: addressData.bairro || formData.bairro,
        cidade: addressData.cidade || formData.cidade,
        estado: addressData.estado || formData.estado
      });
      if (onShowToast) {
        onShowToast("Endereço atualizado pelo CEP!", "success");
      }
    }
  };

  return (
    <form onSubmit={onSubmit} className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 shadow-sm space-y-6">
      <div className="border-b border-brand-border pb-3">
        <h3 className="text-base font-black text-brand-primary uppercase tracking-wide flex items-center gap-2">
          <User className="w-5 h-5 text-brand-text-accent" aria-hidden="true" /> Dados da paciente
        </h3>
        <p className="text-xs text-brand-text-secondary">Mantenha os contatos e endereço atualizados.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">
            Nome completo *
          </label>
          <input
            type="text"
            value={formData.nome}
            onChange={e => onChange({ ...formData, nome: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
            placeholder="Ex: Maria da Silva"
            required
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">
            CPF {disableCpf ? '' : '*'}
          </label>
          <input
            type="text"
            value={formData.cpf}
            disabled={disableCpf}
            onChange={e => onChange({ ...formData, cpf: e.target.value })}
            className={`w-full p-3 text-sm rounded-xl border transition ${
              disableCpf
                ? 'bg-brand-primary-light border-brand-border text-brand-text-secondary cursor-not-allowed'
                : 'bg-brand-bg-page/60 border-brand-border text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20'
            }`}
            placeholder="000.000.000-00"
            required={!disableCpf}
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">
            Data de nascimento
          </label>
          <input
            type="date"
            value={formData.dataNascimento || ''}
            onChange={e => onChange({ ...formData, dataNascimento: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-brand-border">
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-brand-text-accent" aria-hidden="true" /> Sexo *
          </label>
          <select
            required
            value={formData.sexo || ''}
            onChange={e => onChange({ ...formData, sexo: e.target.value as CadastralFormData['sexo'] })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          >
            <option value="">Selecione...</option>
            <option value="Feminino">Feminino</option>
            <option value="Masculino">Masculino</option>
            <option value="Outro">Outro</option>
          </select>
          <p className="text-[10px] text-brand-text-secondary mt-0.5">Obrigatório para prestação de contas</p>
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1 flex items-center gap-1">
            <Palette className="w-3.5 h-3.5 text-brand-text-accent" aria-hidden="true" /> Raça/cor *
          </label>
          <select
            required
            value={formData.raca_cor || ''}
            onChange={e => onChange({ ...formData, raca_cor: e.target.value as CadastralFormData['raca_cor'] })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          >
            <option value="">Selecione...</option>
            <option value="Branca">Branca</option>
            <option value="Preta">Preta</option>
            <option value="Parda">Parda</option>
            <option value="Amarela">Amarela</option>
            <option value="Indígena">Indígena</option>
            <option value="Não Declarada">Não Declarada</option>
          </select>
          <p className="text-[10px] text-brand-text-secondary mt-0.5">Padrão IBGE · Autodeclaração</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1 flex items-center gap-1">
            <Phone className="w-3.5 h-3.5 text-brand-text-accent" aria-hidden="true" /> Telefone *
          </label>
          <input
            type="text"
            value={formData.telefone}
            onChange={e => onChange({ ...formData, telefone: maskPhone(e.target.value) })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
            placeholder="(00) 00000-0000"
            required
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">CNS</label>
          <input
            type="text"
            value={formData.cns}
            onChange={e => onChange({ ...formData, cns: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
            placeholder="000 0000 0000 0000"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-brand-text-accent" aria-hidden="true" /> CEP
          </label>
          <input
            type="text"
            value={formData.cep}
            onChange={e => onChange({ ...formData, cep: maskCEP(e.target.value) })}
            onBlur={handleCepBlur}
            placeholder="00000-000"
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        <div className="md:col-span-2">
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">Logradouro</label>
          <input
            type="text"
            value={formData.rua}
            onChange={e => onChange({ ...formData, rua: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">Número</label>
          <input
            type="text"
            value={formData.numero}
            onChange={e => onChange({ ...formData, numero: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">Bairro</label>
          <input
            type="text"
            value={formData.bairro}
            onChange={e => onChange({ ...formData, bairro: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">Cidade</label>
          <input
            type="text"
            value={formData.cidade}
            onChange={e => onChange({ ...formData, cidade: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-brand-text-primary uppercase tracking-wider block mb-1">UF</label>
          <input
            type="text"
            value={formData.estado}
            onChange={e => onChange({ ...formData, estado: e.target.value })}
            className="w-full p-3 bg-brand-bg-page/60 text-sm text-brand-text-primary rounded-xl border border-brand-border outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
        </div>
      </div>

      <div className="flex justify-end pt-4 border-t border-brand-border">
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-3.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-sm font-bold uppercase rounded-xl cursor-pointer shadow-md disabled:opacity-50 transition"
        >
          {isSubmitting ? 'Salvando...' : submitButtonText}
        </button>
      </div>
    </form>
  );
};

export default PatientCadastralForm;