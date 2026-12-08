// src/components/mfa/MfaDisableForm.tsx

/**
 * @file MfaDisableForm.tsx
 * @description Desabilitação do segundo fator da conta.
 *
 * Exige senha atual e um código válido do método ativo. O backend
 * aceita:
 * - código TOTP do app autenticador, se o método ativo for TOTP;
 * - código de 6 dígitos enviado por e-mail, se o método ativo for e-mail;
 * - código de recuperação no formato XXXX-XXXX-XXXX, como alternativa.
 *
 * Após sucesso, o backend limpa desafios, códigos de recuperação e
 * campos de MFA do usuário, revoga sessões anteriores e reemite o
 * cookie atual. O componente avisa o pai via `onComplete` para que o
 * painel recarregue o status.
 */

import React, { useState } from 'react';
import { AlertCircle, Loader2, ShieldOff } from 'lucide-react';
import { mfaService, mfaErrorMessage } from '../../services/mfaService';

interface MfaDisableFormProps {
  onCancel: () => void;
  onComplete: () => void;
}

export const MfaDisableForm: React.FC<MfaDisableFormProps> = ({
  onCancel,
  onComplete,
}) => {
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!senha || !codigo.trim()) {
      setErrorMessage('Informe a senha e o código atual para continuar.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await mfaService.disable(senha, codigo.trim());
      onComplete();
    } catch (error) {
      setErrorMessage(
        mfaErrorMessage(error, 'Não foi possível desabilitar o MFA.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
          <ShieldOff className="w-5 h-5 text-rose-600" aria-hidden />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-brand-text-primary">
            Desabilitar MFA
          </h3>
          <p className="text-sm text-brand-text-secondary">
            Confirme com a sua senha atual e com um código válido do
            segundo fator. Todas as sessões anteriores serão encerradas.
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
            htmlFor="mfa-disable-password"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Senha atual
          </label>
          <input
            id="mfa-disable-password"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
            disabled={isSubmitting}
            placeholder="••••••••••••"
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mfa-disable-code"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Código atual
          </label>
          <input
            id="mfa-disable-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            disabled={isSubmitting}
            placeholder="000000 ou A1B2-C3D4-E5F6"
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none tracking-wider"
          />
          <p className="text-xs text-brand-text-secondary">
            Aceita código do app autenticador, código por e-mail ou código
            de recuperação.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={isSubmitting || !senha || !codigo.trim()}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            )}
            {isSubmitting ? 'Desabilitando...' : 'Desabilitar MFA'}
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

export default MfaDisableForm;