// src/components/mfa/MfaSettingsPanel.tsx

/**
 * @file MfaSettingsPanel.tsx
 * @description Painel de gestão do MFA do usuário autenticado.
 *
 * Lê o status via GET /api/mfa/status e exibe:
 * - estado atual (habilitado/desabilitado, método, códigos restantes);
 * - ações disponíveis conforme o estado.
 *
 * As ações abrem os subcomponentes (setup, confirm, recovery, disable).
 * Este componente não faz chamadas de escrita diretamente; delega aos
 * subcomponentes, que mantêm seus próprios estados.
 *
 * O vínculo com Google não é exibido nesta versão do painel. Ele faz
 * parte de uma fase futura do projeto. O backend continua retornando
 * o campo `google_vinculado` em GET /api/mfa/status, mas o frontend
 * ignora esse campo por enquanto.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldOff,
  KeyRound,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { mfaService, mfaErrorMessage } from '../../services/mfaService';
import { MfaStatus, MfaMethod } from '../../types';
import { MfaSetupEmail } from './MfaSetupEmail';
import { MfaSetupTotp } from './MfaSetupTotp';
import { MfaDisableForm } from './MfaDisableForm';
import { MfaRegenerateForm } from './MfaRegenerateForm';

type Step =
  | { kind: 'idle' }
  | { kind: 'setup-choice' }
  | { kind: 'setup-email' }
  | { kind: 'setup-totp' }
  | { kind: 'disable' }
  | { kind: 'regenerate' };

export const MfaSettingsPanel: React.FC = () => {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'idle' });

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await mfaService.getStatus();
      setStatus(result);
    } catch (error) {
      setErrorMessage(
        mfaErrorMessage(error, 'Não foi possível carregar o status do MFA.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleChooseMethod = (method: MfaMethod) => {
    setStep(
      method === 'email' ? { kind: 'setup-email' } : { kind: 'setup-totp' },
    );
  };

  const resetToIdle = () => {
    setStep({ kind: 'idle' });
    void loadStatus();
  };

  if (isLoading) {
    return (
      <div
        className="flex items-center gap-2 text-sm text-brand-text-secondary"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
        Carregando status de segurança...
      </div>
    );
  }

  if (errorMessage && !status) {
    return (
      <div
        className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-start gap-2"
        role="alert"
      >
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
        <span>{errorMessage}</span>
      </div>
    );
  }

  if (!status) return null;

  if (step.kind === 'setup-email') {
    return <MfaSetupEmail onCancel={resetToIdle} onComplete={resetToIdle} />;
  }
  if (step.kind === 'setup-totp') {
    return <MfaSetupTotp onCancel={resetToIdle} onComplete={resetToIdle} />;
  }
  if (step.kind === 'disable') {
    return <MfaDisableForm onCancel={resetToIdle} onComplete={resetToIdle} />;
  }
  if (step.kind === 'regenerate') {
    return <MfaRegenerateForm onCancel={resetToIdle} onComplete={resetToIdle} />;
  }

  return (
    <div className="space-y-6">
      <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-4">
        <header className="flex items-center gap-3">
          {status.mfa_habilitado ? (
            <ShieldCheck className="w-6 h-6 text-emerald-600" aria-hidden />
          ) : (
            <ShieldOff className="w-6 h-6 text-brand-text-secondary" aria-hidden />
          )}
          <div>
            <h2 className="text-lg font-bold text-brand-text-primary">
              Autenticação em duas etapas
            </h2>
            <p className="text-sm text-brand-text-secondary">
              {status.mfa_habilitado
                ? `Habilitado via ${
                    status.metodo_preferido === 'totp'
                      ? 'aplicativo autenticador'
                      : 'e-mail'
                  }.`
                : 'Desabilitado. Recomendamos habilitar para proteger sua conta.'}
            </p>
          </div>
        </header>

        {status.mfa_habilitado && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-brand-text-secondary">
                Códigos de recuperação restantes
              </dt>
              <dd className="font-bold text-brand-text-primary">
                {status.codigos_recuperacao_restantes}
              </dd>
            </div>
          </dl>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          {!status.mfa_habilitado && (
            <button
              type="button"
              onClick={() => setStep({ kind: 'setup-choice' })}
              className="px-4 py-2 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition"
            >
              Habilitar MFA
            </button>
          )}

          {status.mfa_habilitado && (
            <>
              <button
                type="button"
                onClick={() => setStep({ kind: 'regenerate' })}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-brand-border text-sm font-medium text-brand-text-primary hover:bg-brand-accent-light transition"
              >
                <KeyRound className="w-4 h-4" aria-hidden />
                Regenerar códigos
              </button>
              <button
                type="button"
                onClick={() => setStep({ kind: 'disable' })}
                className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 text-sm font-medium hover:bg-rose-50 transition"
              >
                Desabilitar MFA
              </button>
            </>
          )}
        </div>
      </section>

      {step.kind === 'setup-choice' && (
        <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-bold text-brand-text-primary">
            Escolha o método de segundo fator
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleChooseMethod('email')}
              className="p-4 rounded-xl border border-brand-border hover:border-brand-accent-strong text-left transition"
            >
              <p className="font-bold text-brand-text-primary">E-mail</p>
              <p className="text-xs text-brand-text-secondary">
                Receba um código no seu e-mail cadastrado.
              </p>
            </button>
            <button
              type="button"
              onClick={() => handleChooseMethod('totp')}
              className="p-4 rounded-xl border border-brand-border hover:border-brand-accent-strong text-left transition"
            >
              <p className="font-bold text-brand-text-primary">
                Aplicativo autenticador
              </p>
              <p className="text-xs text-brand-text-secondary">
                Use um app como Google Authenticator.
              </p>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setStep({ kind: 'idle' })}
            className="text-sm text-brand-text-secondary hover:text-brand-text-primary"
          >
            Cancelar
          </button>
        </section>
      )}
    </div>
  );
};

export default MfaSettingsPanel;