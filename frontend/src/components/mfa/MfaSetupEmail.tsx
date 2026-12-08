// src/components/mfa/MfaSetupEmail.tsx

/**
 * @file MfaSetupEmail.tsx
 * @description Habilitação do segundo fator por e-mail.
 *
 * Fluxo:
 * 1. Ao montar, chama POST /api/mfa/enable com method=email.
 * 2. O backend envia um código ao e-mail atual e retorna challenge_id.
 * 3. Renderiza MfaConfirmForm com o challenge_id.
 * 4. Quando o usuário confirma o código, o MfaConfirmForm devolve os
 *    códigos de recuperação via callback.
 * 5. Renderiza MfaRecoveryCodes para exibição única.
 *
 * Este componente cuida apenas da orquestração do fluxo. As chamadas
 * de API acontecem em MfaConfirmForm e MfaRecoveryCodes, que mantêm
 * seus próprios estados.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { mfaService, mfaErrorMessage } from '../../services/mfaService';
import { MfaConfirmForm } from './MfaConfirmForm';
import { MfaRecoveryCodes } from './MfaRecoveryCodes';

interface MfaSetupEmailProps {
  onCancel: () => void;
  onComplete: () => void;
}

type Step =
  | { kind: 'enviando' }
  | { kind: 'aguardando-codigo'; challengeId: string }
  | { kind: 'mostrando-codigos'; codigos: string[] }
  | { kind: 'erro'; mensagem: string };

export const MfaSetupEmail: React.FC<MfaSetupEmailProps> = ({
  onCancel,
  onComplete,
}) => {
  const [step, setStep] = useState<Step>({ kind: 'enviando' });

  const solicitarCodigo = useCallback(async () => {
    setStep({ kind: 'enviando' });
    try {
      const resposta = await mfaService.enable('email');
      if (!resposta.challenge_id) {
        setStep({
          kind: 'erro',
          mensagem: 'O servidor não retornou o identificador do desafio.',
        });
        return;
      }
      setStep({
        kind: 'aguardando-codigo',
        challengeId: resposta.challenge_id,
      });
    } catch (error) {
      setStep({
        kind: 'erro',
        mensagem: mfaErrorMessage(
          error,
          'Não foi possível enviar o código de verificação.',
        ),
      });
    }
  }, []);

  useEffect(() => {
    void solicitarCodigo();
  }, [solicitarCodigo]);

  if (step.kind === 'enviando') {
    return (
      <section
        className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-4"
        role="status"
        aria-live="polite"
      >
        <header className="space-y-1">
          <h3 className="text-base font-bold text-brand-text-primary">
            Habilitar MFA por e-mail
          </h3>
          <p className="text-sm text-brand-text-secondary">
            Enviando código de verificação para o seu e-mail cadastrado.
          </p>
        </header>
        <div className="flex items-center gap-2 text-sm text-brand-text-secondary">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
          Aguardando resposta do servidor...
        </div>
      </section>
    );
  }

  if (step.kind === 'erro') {
    return (
      <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-4">
        <div
          className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-start gap-2"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
          <span>{step.mensagem}</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void solicitarCodigo()}
            className="px-4 py-2 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition"
          >
            Tentar novamente
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="text-sm text-brand-text-secondary hover:text-brand-text-primary"
          >
            Voltar
          </button>
        </div>
      </section>
    );
  }

  if (step.kind === 'aguardando-codigo') {
    return (
      <MfaConfirmForm
        challengeId={step.challengeId}
        methodLabel="e-mail"
        onCancel={onCancel}
        onConfirmed={(codigos) =>
          setStep({ kind: 'mostrando-codigos', codigos })
        }
      />
    );
  }

  return (
    <MfaRecoveryCodes
      codes={step.codigos}
      onAcknowledge={onComplete}
    />
  );
};

export default MfaSetupEmail;