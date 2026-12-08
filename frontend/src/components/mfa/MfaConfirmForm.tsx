// src/components/mfa/MfaConfirmForm.tsx

/**
 * @file MfaConfirmForm.tsx
 * @description Formulário de confirmação do código de segundo fator.
 *
 * Usado para confirmar a habilitação de MFA por e-mail e por TOTP.
 *
 * Comportamento:
 * - Campo de código com 6 dígitos.
 * - Botão de confirmar chama POST /api/mfa/confirm.
 * - Em caso de sucesso, devolve os códigos de recuperação para o pai
 *   via callback `onConfirmed`.
 * - Em caso de erro, exibe a mensagem retornada pelo backend.
 *
 * O parâmetro `challengeId` é opcional e serve apenas para identificar
 * o desafio no fluxo de e-mail. No fluxo TOTP, o backend valida o
 * código contra o segredo cifrado e não precisa do challenge_id.
 */

import React, { useState } from 'react';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { mfaService, mfaErrorMessage } from '../../services/mfaService';

interface MfaConfirmFormProps {
  challengeId?: string;
  methodLabel: string;
  onCancel: () => void;
  onConfirmed: (codigos: string[]) => void;
}

export const MfaConfirmForm: React.FC<MfaConfirmFormProps> = ({
  methodLabel,
  onCancel,
  onConfirmed,
}) => {
  const [codigo, setCodigo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalizado = codigo.trim();
    if (!normalizado) {
      setErrorMessage('Informe o código recebido para continuar.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const resposta = await mfaService.confirm(normalizado);
      onConfirmed(resposta.codigos_recuperacao);
    } catch (error) {
      setErrorMessage(
        mfaErrorMessage(error, 'Código inválido ou expirado.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-accent-light flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-brand-text-accent" aria-hidden />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-brand-text-primary">
            Confirme o código
          </h3>
          <p className="text-sm text-brand-text-secondary">
            Informe o código gerado pelo seu {methodLabel} para ativar o
            segundo fator.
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
            htmlFor="mfa-confirm-code"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Código de verificação
          </label>
          <input
            id="mfa-confirm-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            disabled={isSubmitting}
            placeholder="000000"
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none tracking-widest text-center font-mono text-lg"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={isSubmitting || !codigo.trim()}
            className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            )}
            {isSubmitting ? 'Confirmando...' : 'Confirmar'}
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

export default MfaConfirmForm;