// src/components/modals/DossiePacienteModal/DossieHeader.tsx

import React from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { UserRegistration } from '../../../types';
import { CadastralFormData } from '../../PatientCadastralForm';

interface DossieHeaderProps {
  paciente: UserRegistration;
  cadastralData: CadastralFormData;
  onClose: () => void;
  closeButtonRef?: React.RefObject<HTMLButtonElement>;
}

export const DossieHeader: React.FC<DossieHeaderProps> = ({
  paciente,
  cadastralData,
  onClose,
  closeButtonRef,
}) => {
  return (
    <div className="bg-brand-primary text-white p-5 md:p-6 flex justify-between items-center shrink-0 shadow-sm">
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold uppercase tracking-wider bg-brand-accent-strong text-brand-on-accent px-3 py-1 rounded-md">
            Dossiê da paciente
          </span>
          {paciente.isPartial && (
            <span className="text-xs font-bold bg-amber-400 text-amber-950 px-3 py-1 rounded-md flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Cadastro parcial
            </span>
          )}
        </div>
        <h2 id="dossie-paciente-title" className="text-2xl font-black tracking-tight text-white">
          {paciente.name}
        </h2>
        <div className="flex items-center gap-4 text-xs md:text-sm text-white/80 font-mono">
          <span>
            <strong>CPF:</strong> {paciente.cpf}
          </span>
          <span aria-hidden="true">•</span>
          <span>
            <strong>Fone:</strong> {cadastralData.telefone || 'Não informado'}
          </span>
        </div>
      </div>
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
        title="Fechar (Esc)"
        aria-label="Fechar dossiê"
      >
        <X className="w-6 h-6" aria-hidden="true" />
      </button>
    </div>
  );
};