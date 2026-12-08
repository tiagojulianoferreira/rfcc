// src/components/account/EmailChangeForm.tsx

/**
 * @file EmailChangeForm.tsx
 * @description Troca de e-mail em duas etapas.
 *
 * Fluxo:
 * 1. Usuário informa novo e-mail e senha atual.
 * 2. Frontend chama POST /api/account/email/change-request e recebe
 *    `change_id`. O backend envia dois códigos: um para o e-mail atual,
 *    outro para o novo.
 * 3. Usuário informa os dois códigos.
 * 4. Frontend chama POST /api/account/email/confirm.
 * 5. Backend atualiza o e-mail, revoga sessões anteriores e reemite o
 *    cookie atual. O usuário permanece logado.
 *
 * O formulário usa dois passos internos. A troca de passo é feita com
 * base no `change_id` recebido.
 */

import React, { useState } from 'react';
import { AlertCircle, CheckCircle, Loader2, Mail } from 'lucide-react';
import { accountService, accountErrorMessage } from '../../services/accountService';
import { useSession } from '../../context/AuthContext';
import { normalizeRFCCUser } from '../../types';

type Step =
  | { kind: 'solicitar' }
  | { kind: 'confirmar'; changeId: string; novoEmail: string };

export const EmailChangeForm: React.FC = () => {
  const { setAuthenticatedUser } = useSession();
  const [step, setStep] = useState<Step>({ kind: 'solicitar' });
  const [novoEmail, setNovoEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigoAtual, setCodigoAtual] = useState('');
  const [codigoNovo, setCodigoNovo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSolicitar = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const emailNormalizado = novoEmail.trim().toLowerCase();
    if (!emailNormalizado || !senha) {
      setErrorMessage('Informe o novo e-mail e a senha atual.');
      return;
    }

    setIsSubmitting(true);
    try {
      const resposta = await accountService.requestEmailChange(
        emailNormalizado,
        senha,
      );
      setStep({
        kind: 'confirmar',
        changeId: resposta.change_id,
        novoEmail: emailNormalizado,
      });
      setSenha('');
      setSuccessMessage(
        'Códigos enviados. Confirme no e-mail atual e no novo.',
      );
    } catch (error) {
      setErrorMessage(
        accountErrorMessage(
          error,
          'Não foi possível solicitar a troca de e-mail.',
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (step.kind !== 'confirmar') return;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!codigoAtual.trim() || !codigoNovo.trim()) {
      setErrorMessage('Informe os dois códigos recebidos.');
      return;
    }

    setIsSubmitting(true);
    try {
      const usuario = await accountService.confirmEmailChange(
        step.changeId,
        codigoAtual.trim(),
        codigoNovo.trim(),
      );
      const normalizado = normalizeRFCCUser(usuario);
      if (normalizado) setAuthenticatedUser(normalizado);
      setStep({ kind: 'solicitar' });
      setNovoEmail('');
      setCodigoAtual('');
      setCodigoNovo('');
      setSuccessMessage('E-mail alterado com sucesso.');
    } catch (error) {
      setErrorMessage(
        accountErrorMessage(error, 'Não foi possível confirmar a troca.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelar = () => {
    setStep({ kind: 'solicitar' });
    setNovoEmail('');
    setSenha('');
    setCodigoAtual('');
    setCodigoNovo('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-accent-light flex items-center justify-center shrink-0">
          <Mail className="w-5 h-5 text-brand-text-accent" aria-hidden />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-brand-text-primary">
            Troca de e-mail
          </h2>
          <p className="text-sm text-brand-text-secondary">
            A troca exige confirmação no e-mail atual e no novo, para
            proteger a sua conta.
          </p>
        </div>
      </header>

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

      {step.kind === 'solicitar' ? (
        <form onSubmit={handleSolicitar} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="email-new"
              className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
            >
              Novo e-mail
            </label>
            <input
              id="email-new"
              type="email"
              autoComplete="email"
              value={novoEmail}
              onChange={(event) => setNovoEmail(event.target.value)}
              disabled={isSubmitting}
              placeholder="novo@liga.com"
              className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="email-password"
              className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
            >
              Senha atual
            </label>
            <input
              id="email-password"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              disabled={isSubmitting}
              className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !novoEmail.trim() || !senha}
            className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            )}
            {isSubmitting ? 'Enviando...' : 'Solicitar troca'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirmar} className="space-y-4" noValidate>
          <p className="text-sm text-brand-text-secondary">
            Enviamos um código para o e-mail atual e outro para{' '}
            <strong className="text-brand-text-primary">
              {step.novoEmail}
            </strong>
            . Informe os dois para concluir.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="email-code-current"
              className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
            >
              Código do e-mail atual
            </label>
            <input
              id="email-code-current"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={codigoAtual}
              onChange={(event) => setCodigoAtual(event.target.value)}
              disabled={isSubmitting}
              placeholder="000000"
              className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none tracking-widest text-center font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="email-code-new"
              className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
            >
              Código do novo e-mail
            </label>
            <input
              id="email-code-new"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={codigoNovo}
              onChange={(event) => setCodigoNovo(event.target.value)}
              disabled={isSubmitting}
              placeholder="000000"
              className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none tracking-widest text-center font-mono"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={isSubmitting || !codigoAtual.trim() || !codigoNovo.trim()}
              className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
            >
              {isSubmitting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
              )}
              {isSubmitting ? 'Confirmando...' : 'Confirmar troca'}
            </button>
            <button
              type="button"
              onClick={handleCancelar}
              disabled={isSubmitting}
              className="text-sm text-brand-text-secondary hover:text-brand-text-primary disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

export default EmailChangeForm;