// src/components/mfa/MfaRegenerateForm.tsx

/**
 * @file MfaRegenerateForm.tsx
 * @description Regeneração do conjunto de códigos de recuperação.
 *
 * Exige a senha atual. O backend remove todos os códigos antigos
 * (usados ou não) e gera 10 novos. Os códigos em claro só aparecem
 * nesta resposta; depois disso, apenas os hashes ficam no banco.
 *
 * Reaproveita MfaRecoveryCodes para exibir os códigos com aviso,
 * botões de copiar e baixar, e checkbox de confirmação.
 */

import React, { useState } from 'react';
import { AlertCircle, KeyRound, Loader2 } from 'lucide-react';
import { mfaService, mfaErrorMessage } from '../../services/mfaService';
import { MfaRecoveryCodes } from './MfaRecoveryCodes';

interface MfaRegenerateFormProps {
  onCancel: () => void;
  onComplete: () => void;
}

type Step =
  | { kind: 'formulario' }
  | { kind: 'mostrando-codigos'; codigos: string[] };

export const MfaRegenerateForm: React.FC<MfaRegenerateFormProps> = ({
  onCancel,
  onComplete,
}) => {
  const [senha, setSenha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'formulario' });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!senha) {
      setErrorMessage('Informe a senha atual para continuar.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const resposta = await mfaService.regenerateRecoveryCodes(senha);
      setStep({ kind: 'mostrando-codigos', codigos: resposta.codigos_recuperacao });
    } catch (error) {
      setErrorMessage(
        mfaErrorMessage(
          error,
          'Não foi possível regenerar os códigos de recuperação.',
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step.kind === 'mostrando-codigos') {
    return (
      <MfaRecoveryCodes
        codes={step.codigos}
        onAcknowledge={onComplete}
      />
    );
  }

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-accent-light flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 text-brand-text-accent" aria-hidden />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-brand-text-primary">
            Regenerar códigos de recuperação
          </h3>
          <p className="text-sm text-brand-text-secondary">
            Os códigos antigos serão invalidados. Novos códigos serão
            gerados e exibidos uma única vez.
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errorMessage && (
          <div
            className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-start gap-2"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="mfa-regenerate-password"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Senha atual
          </label>
          <input
            id="mfa-regenerate-password"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
            disabled={isSubmitting}
            placeholder="••••••••••••"
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={isSubmitting || !senha}
            className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            )}
            {isSubmitting ? 'Gerando...' : 'Gerar novos códigos'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="text-sm text-brand-text-secondary hover:text-brand-text-primary disabled:opacity-50"
          >
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
};

export default MfaRegenerateForm;