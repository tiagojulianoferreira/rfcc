// src/components/mfa/MfaRecoveryCodes.tsx

/**
 * @file MfaRecoveryCodes.tsx
 * @description Exibição única dos códigos de recuperação.
 *
 * O backend só exibe os códigos uma vez, no momento em que o MFA é
 * habilitado. Depois disso, apenas os hashes ficam no banco. Este
 * componente é a única chance do usuário guardá-los.
 *
 * Comportamento:
 * - Exibe os códigos em lista monoespaçada.
 * - Botão de copiar (usa a API Clipboard).
 * - Botão de baixar como arquivo .txt.
 * - Checkbox de confirmação antes de permitir concluir.
 */

import React, { useState } from 'react';
import { AlertTriangle, Copy, Check, Download } from 'lucide-react';

interface MfaRecoveryCodesProps {
  codes: string[];
  onAcknowledge: () => void;
}

export const MfaRecoveryCodes: React.FC<MfaRecoveryCodesProps> = ({
  codes,
  onAcknowledge,
}) => {
  const [copiado, setCopiado] = useState(false);
  const [guardado, setGuardado] = useState(false);

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  const handleBaixar = () => {
    const conteudo = [
      'Codigos de recuperacao RFCC',
      'Gerados em ' + new Date().toLocaleString('pt-BR'),
      '',
      'Guarde estes codigos em local seguro. Cada codigo pode ser',
      'usado uma unica vez, caso voce perca o acesso ao segundo fator.',
      '',
      ...codes,
      '',
    ].join('\n');

    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'codigos-recuperacao-rfcc.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="space-y-2">
        <h3 className="text-base font-bold text-brand-text-primary">
          Códigos de recuperação
        </h3>
        <div
          className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-sm flex items-start gap-2"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
          <span>
            Estes códigos são exibidos uma única vez. Guarde-os em local
            seguro. Se você perder o acesso ao segundo fator, cada código
            pode ser usado uma vez para entrar na sua conta.
          </span>
        </div>
      </header>

      <div className="bg-brand-bg-page/60 rounded-xl border border-brand-border p-4">
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-sm text-brand-text-primary">
          {codes.map((code) => (
            <li key={code} className="tracking-wider">
              {code}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void handleCopiar()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-brand-border text-sm font-medium text-brand-text-primary hover:bg-brand-accent-light transition"
        >
          {copiado ? (
            <>
              <Check className="w-4 h-4" aria-hidden />
              Copiado
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" aria-hidden />
              Copiar todos
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleBaixar}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-brand-border text-sm font-medium text-brand-text-primary hover:bg-brand-accent-light transition"
        >
          <Download className="w-4 h-4" aria-hidden />
          Baixar como .txt
        </button>
      </div>

      <label className="flex items-start gap-3 text-sm text-brand-text-primary">
        <input
          type="checkbox"
          checked={guardado}
          onChange={(event) => setGuardado(event.target.checked)}
          className="mt-0.5 w-4 h-4 rounded border-brand-border text-brand-accent-strong focus:ring-brand-accent-strong"
        />
        <span>
          Confirmo que guardei os códigos em local seguro e entendo que não
          serão exibidos novamente.
        </span>
      </label>

      <div>
        <button
          type="button"
          disabled={!guardado}
          onClick={onAcknowledge}
          className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          Concluir
        </button>
      </div>
    </section>
  );
};

export default MfaRecoveryCodes;