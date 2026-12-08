// src/components/modals/DossiePacienteModal/tabs/LaudosTab.tsx

import React from 'react';
import { PreventivoItem } from '../types';
import { LoadingState } from '../../../ui/FeedbackStates';

interface LaudosTabProps {
  historicoPreventivos: PreventivoItem[];
  isLoading: boolean;
}

export const LaudosTab: React.FC<LaudosTabProps> = ({
  historicoPreventivos,
  isLoading,
}) => {
  if (isLoading) {
    return <LoadingState label="Carregando laudos..." />;
  }

  if (historicoPreventivos.length === 0) {
    return (
      <div className="bg-brand-bg-card p-8 text-center text-sm text-brand-text-secondary rounded-2xl italic border border-brand-border">
        Nenhum laudo de preventivo registrado.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-brand-bg-card p-4 rounded-xl border border-brand-border">
        <div>
          <h4 className="text-sm font-extrabold text-brand-primary uppercase tracking-wider">
            Exames citopatológicos
          </h4>
          <p className="text-xs text-brand-text-secondary">Resultados e condutas registradas.</p>
        </div>
      </div>

      <div className="space-y-3">
        {historicoPreventivos.map((prev) => (
          <div
            key={prev.id}
            className="bg-brand-bg-card p-5 rounded-2xl border border-brand-border space-y-3 shadow-sm"
          >
            <div className="flex justify-between items-center border-b border-brand-border pb-2">
              <span className="text-xs font-bold text-brand-primary font-mono">
                {new Date(prev.data_registro).toLocaleDateString('pt-BR')}
              </span>
              <span className="text-xs text-brand-text-secondary font-medium">
                {prev.profissional_nome}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-brand-primary-light p-3 rounded-xl border border-brand-border">
                <strong className="text-brand-text-primary block mb-0.5">Epitélio:</strong>
                <span className="text-brand-text-secondary">{prev.epitelio_representado || '—'}</span>
              </div>
              <div className="bg-brand-primary-light p-3 rounded-xl border border-brand-border">
                <strong className="text-brand-text-primary block mb-0.5">Microbiologia:</strong>
                <span className="text-brand-text-secondary">{prev.microbiologia || '—'}</span>
              </div>
              <div className="md:col-span-2 bg-brand-primary-light p-3 rounded-xl border border-brand-border">
                <strong className="text-brand-text-primary block mb-0.5">Resultado:</strong>
                <span className="text-brand-text-primary font-semibold">{prev.resultado || '—'}</span>
              </div>
              {prev.conduta && (
                <div className="md:col-span-2 bg-brand-accent-light p-3 rounded-xl border border-brand-accent-border">
                  <strong className="text-brand-text-accent block mb-0.5 font-bold">Conduta:</strong>
                  <span className="text-brand-text-primary font-medium">{prev.conduta}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};