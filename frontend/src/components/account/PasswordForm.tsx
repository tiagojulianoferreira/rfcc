// src/components/account/PasswordForm.tsx

/**
 * @file PasswordForm.tsx
 * @description Troca de senha do próprio usuário.
 *
 * Exige senha atual e nova senha. Após sucesso, o backend revoga as
 * sessões anteriores via incremento de `token_version` e reemite o
 * cookie da sessão atual. O formulário limpa os campos e exibe a
 * mensagem de sucesso.
 */

import React, { useState } from 'react';
import { AlertCircle, CheckCircle, Loader2, KeyRound } from 'lucide-react';
import { accountService, accountErrorMessage } from '../../services/accountService';

export const PasswordForm: React.FC = () => {
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!senhaAtual || !novaSenha || !confirmacao) {
      setErrorMessage('Preencha a senha atual, a nova senha e a confirmação.');
      return;
    }
    if (novaSenha !== confirmacao) {
      setErrorMessage('A confirmação não confere com a nova senha.');
      return;
    }
    if (novaSenha.length < 8) {
      setErrorMessage('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (novaSenha === senhaAtual) {
      setErrorMessage('A nova senha deve ser diferente da atual.');
      return;
    }

    setIsSubmitting(true);
    try {
      await accountService.changePassword(senhaAtual, novaSenha);
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmacao('');
      setSuccessMessage(
        'Senha alterada com sucesso. As outras sessões foram encerradas.',
      );
    } catch (error) {
      setErrorMessage(
        accountErrorMessage(error, 'Não foi possível alterar a senha.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-accent-light flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 text-brand-text-accent" aria-hidden />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-brand-text-primary">Senha</h2>
          <p className="text-sm text-brand-text-secondary">
            A troca de senha encerra todas as outras sessões ativas.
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
        {successMessage && (
          <div
            className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-sm flex items-start gap-2"
            role="status"
            aria-live="polite"
          >
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="password-current"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Senha atual
          </label>
          <input
            id="password-current"
            type="password"
            autoComplete="current-password"
            value={senhaAtual}
            onChange={(event) => setSenhaAtual(event.target.value)}
            disabled={isSubmitting}
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password-new"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Nova senha
          </label>
          <input
            id="password-new"
            type="password"
            autoComplete="new-password"
            value={novaSenha}
            onChange={(event) => setNovaSenha(event.target.value)}
            disabled={isSubmitting}
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
          />
          <p className="text-xs text-brand-text-secondary">
            Mínimo de 8 caracteres.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password-confirm"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Confirmar nova senha
          </label>
          <input
            id="password-confirm"
            type="password"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(event) => setConfirmacao(event.target.value)}
            disabled={isSubmitting}
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
          />
        </div>

        <div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            )}
            {isSubmitting ? 'Alterando...' : 'Alterar senha'}
          </button>
        </div>
      </form>
    </section>
  );
};

export default PasswordForm;