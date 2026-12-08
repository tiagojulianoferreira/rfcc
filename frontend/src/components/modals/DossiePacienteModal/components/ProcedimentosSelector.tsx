// src/components/modals/DossiePacienteModal/components/ProcedimentosSelector.tsx

import React from 'react';
// import { ProcedimentoItem } from '../types';

interface ProcedimentoItem {
  id: number;
  nome: string;
  categoria: string;
}

interface ProcedimentosSelectorProps {
  procedimentos: ProcedimentoItem[];
  selecionados: number[];
  onToggle: (id: number) => void;
  disabled?: boolean;
}

export const ProcedimentosSelector: React.FC<ProcedimentosSelectorProps> = ({
  procedimentos,
  selecionados,
  onToggle,
  disabled = false,
}) => {
  if (procedimentos.length === 0) {
    return (
      <div className="text-xs text-slate-400 italic">Nenhum procedimento adicional cadastrado no banco.</div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2.5">
      {procedimentos.map((proc) => {
        const active = selecionados.includes(proc.id);
        return (
          <button
            type="button"
            key={proc.id}
            onClick={() => onToggle(proc.id)}
            disabled={disabled}
            className={`text-xs font-bold px-4 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
              active
                ? 'bg-[#1D2E60] text-white border-[#1D2E60] shadow-xs scale-[1.02]'
                : 'bg-white text-slate-700 border-slate-300 hover:border-pink-400 hover:bg-pink-50/30'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span>{active ? '✓' : '+'}</span>
            <span>{proc.nome}</span>
          </button>
        );
      })}
    </div>
  );
};