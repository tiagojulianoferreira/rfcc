import React from 'react';

export interface CampoSchema {
  id: string;
  label: string;
  tipo: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox' | 'radio' | 'multiselect';
  opcoes?: string[];
  obrigatorio?: boolean;
  placeholder?: string;
}

interface DynamicFormRendererProps {
  schema: CampoSchema[];
  values: Record<string, any>;
  onChange: (fieldId: string, value: any) => void;
}

export const DynamicFormRenderer: React.FC<DynamicFormRendererProps> = ({ schema, values, onChange }) => {
  if (!schema || schema.length === 0) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
      {schema.map((campo) => {
        const valorAtual = values[campo.id] ?? '';

        return (
          <div key={campo.id} className={campo.tipo === 'textarea' ? 'md:col-span-2' : ''}>
            <label className="text-[10px] font-extrabold text-slate-700 block mb-1 uppercase tracking-wider">
              {campo.label} {campo.obrigatorio && <span className="text-red-500">*</span>}
            </label>

            {(campo.tipo === 'text' || campo.tipo === 'number' || campo.tipo === 'date') && (
              <input
                type={campo.tipo}
                required={campo.obrigatorio}
                placeholder={campo.placeholder || ''}
                value={valorAtual}
                onChange={(e) => onChange(campo.id, e.target.value)}
                className="w-full bg-slate-50 p-2 text-sm rounded-lg border border-slate-200 focus:border-[#EA4A7A] focus:bg-white outline-none transition"
              />
            )}

            {campo.tipo === 'select' && (
              <select
                required={campo.obrigatorio}
                value={valorAtual}
                onChange={(e) => onChange(campo.id, e.target.value)}
                className="w-full bg-slate-50 p-2 text-sm rounded-lg border border-slate-200 focus:border-[#EA4A7A] focus:bg-white outline-none transition"
              >
                <option value="">Selecione...</option>
                {campo.opcoes?.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            )}

            {campo.tipo === 'checkbox' && (
              <label className="flex items-center gap-2 pt-1 text-sm text-slate-700 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={Boolean(valorAtual)}
                  onChange={(e) => onChange(campo.id, e.target.checked)}
                  className="accent-[#EA4A7A] w-4 h-4 rounded"
                />
                <span>{campo.placeholder || 'Sim'}</span>
              </label>
            )}

            {campo.tipo === 'radio' && (
              <div className="flex flex-wrap gap-3 pt-1">
                {campo.opcoes?.map((opt) => (
                  <label key={opt} className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name={campo.id}
                      checked={valorAtual === opt}
                      onChange={() => onChange(campo.id, opt)}
                      className="accent-[#EA4A7A]"
                    />
                    {opt}
                  </label>
                ))}
              </div>
            )}

            {campo.tipo === 'multiselect' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {campo.opcoes?.map((opt) => {
                  const selecaoAtual: string[] = Array.isArray(valorAtual) ? valorAtual : [];
                  const isChecked = selecaoAtual.includes(opt);

                  return (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => {
                        if (isChecked) {
                          onChange(campo.id, selecaoAtual.filter((i) => i !== opt));
                        } else {
                          onChange(campo.id, [...selecaoAtual, opt]);
                        }
                      }}
                      className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                        isChecked
                          ? 'bg-[#1D2E60] text-white border-[#1D2E60]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-pink-300'
                      }`}
                    >
                      {isChecked ? '✓' : '+'} {opt}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default DynamicFormRenderer;