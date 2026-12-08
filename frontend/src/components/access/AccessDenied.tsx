import React from 'react';
import { Lock } from 'lucide-react';

interface AccessDeniedProps {
  title?: string;
  description?: string;
  onBack?: () => void;
}

export const AccessDenied: React.FC<AccessDeniedProps> = ({
  title = 'Acesso restrito',
  description = 'Esta área está disponível apenas para pessoas autorizadas.',
  onBack
}) => (
  <section
    aria-labelledby="access-denied-title"
    className="bg-white p-8 rounded-2xl border border-slate-100 text-center space-y-4 max-w-md mx-auto my-12 shadow-sm font-sans"
  >
    <Lock className="w-12 h-12 text-[#EA4A7A] mx-auto opacity-80" aria-hidden="true" />
    <h2 id="access-denied-title" className="text-lg font-extrabold text-[#1D2E60]">
      {title}
    </h2>
    <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
    {onBack && (
      <button
        type="button"
        onClick={onBack}
        className="py-2.5 px-6 bg-[#1D2E60] text-white text-xs font-bold uppercase rounded-xl hover:bg-[#15224a] transition inline-block cursor-pointer font-sans"
      >
        Voltar para Agendamentos
      </button>
    )}
  </section>
);
