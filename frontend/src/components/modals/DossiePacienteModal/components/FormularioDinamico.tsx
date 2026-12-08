// src/components/modals/DossiePacienteModal/components/FormularioDinamico.tsx

import React from 'react';
import { DynamicFormRenderer, CampoSchema } from '../../../DynamicFormRenderer';

interface FormularioDinamicoProps {
  template: {
    id: number;
    titulo: string;
    categoria: string;
    descricao?: string;
    campos_schema: CampoSchema[];
  } | null;
  values: Record<string, any>;
  onChange: (fieldId: string, value: any) => void;
}

export const FormularioDinamico: React.FC<FormularioDinamicoProps> = ({
  template,
  values,
  onChange,
}) => {
  if (!template) return null;

  return (
    <div className="pt-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
      {template.descricao && (
        <p className="text-xs text-slate-500 italic mb-4">{template.descricao}</p>
      )}
      <DynamicFormRenderer schema={template.campos_schema} values={values} onChange={onChange} />
    </div>
  );
};