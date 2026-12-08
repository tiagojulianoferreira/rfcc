// src/components/modals/DossiePacienteModal/tabs/CadastralTab.tsx

import React from 'react';
import { User } from 'lucide-react';
import { PatientCadastralForm, CadastralFormData } from '../../../PatientCadastralForm';

interface CadastralTabProps {
  cadastralData: CadastralFormData;
  setCadastralData: (data: CadastralFormData) => void;
  isSubmitting: boolean;
  handleSalvarCadastral: () => Promise<void>;
}

export const CadastralTab: React.FC<CadastralTabProps> = ({
  cadastralData,
  setCadastralData,
  isSubmitting,
  handleSalvarCadastral,
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 shadow-sm">
        <div className="border-b border-brand-border pb-4">
          <h3 className="text-base font-black text-brand-primary uppercase tracking-wide flex items-center gap-2">
            <User className="w-5 h-5 text-brand-text-accent" aria-hidden="true" /> Dados cadastrais
          </h3>
          <p className="text-xs text-brand-text-secondary mt-0.5">
            Atualize os dados de contato e endereço da paciente.
          </p>
        </div>
      </div>

      <PatientCadastralForm
        formData={cadastralData}
        onChange={setCadastralData}
        onSubmit={(e) => {
          e.preventDefault();
          void handleSalvarCadastral();
        }}
        isSubmitting={isSubmitting}
        submitButtonText="Atualizar"
      />
    </div>
  );
};