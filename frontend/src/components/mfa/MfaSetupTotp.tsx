// src/components/mfa/MfaSetupTotp.tsx

/**
 * @file MfaSetupTotp.tsx
 * @description Habilitação do segundo fator por aplicativo autenticador (TOTP).
 *
 * Fluxo:
 * 1. Ao montar, chama POST /api/mfa/enable com method=totp.
 * 2. O backend gera um segredo, cifra e persiste, e devolve:
 *    - secret_base32: segredo em base32 para cópia manual.
 *    - otpauth_url: URI para apps que aceitam URL direta.
 *    - qr_code_base64: PNG do QR Code em base64 (sem prefixo data:).
 * 3. Exibe o QR Code e o segredo com botão de copiar.
 * 4. Renderiza MfaConfirmForm para o usuário digitar o primeiro código
 *    gerado pelo app.
 * 5. Quando o código é confirmado, o MfaConfirmForm devolve os códigos
 *    de recuperação via callback.
 * 6. Renderiza MfaRecoveryCodes para exibição única.
 *
 * Este componente cuida apenas da orquestração. As chamadas de escrita
 * acontecem em MfaConfirmForm, que mantém seu próprio estado.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Copy, Loader2, ShieldCheck } from 'lucide-react';
import { mfaService, mfaErrorMessage } from '../../services/mfaService';
import { MfaConfirmForm } from './MfaConfirmForm';
import { MfaRecoveryCodes } from './MfaRecoveryCodes';

interface MfaSetupTotpProps {
  onCancel: () => void;
  onComplete: () => void;
}

interface SetupData {
  secret_base32: string;
  otpauth_url: string;
  qr_code_base64: string;
}

type Step =
  | { kind: 'gerando' }
  | { kind: 'aguardando-codigo'; setup: SetupData }
  | { kind: 'mostrando-codigos'; codigos: string[] }
  | { kind: 'erro'; mensagem: string };

export const MfaSetupTotp: React.FC<MfaSetupTotpProps> = ({
  onCancel,
  onComplete,
}) => {
  const [step, setStep] = useState<Step>({ kind: 'gerando' });
  const [copiado, setCopiado] = useState(false);

  const gerarSegredo = useCallback(async () => {
    setStep({ kind: 'gerando' });
    try {
      const resposta = await mfaService.enable('totp');
      if (
        !resposta.secret_base32 ||
        !resposta.otpauth_url ||
        !resposta.qr_code_base64
      ) {
        setStep({
          kind: 'erro',
          mensagem:
            'O servidor não retornou os dados necessários para o TOTP.',
        });
        return;
      }
      setStep({
        kind: 'aguardando-codigo',
        setup: {
          secret_base32: resposta.secret_base32,
          otpauth_url: resposta.otpauth_url,
          qr_code_base64: resposta.qr_code_base64,
        },
      });
    } catch (error) {
      setStep({
        kind: 'erro',
        mensagem: mfaErrorMessage(
          error,
          'Não foi possível iniciar a configuração do TOTP.',
        ),
      });
    }
  }, []);

  useEffect(() => {
    void gerarSegredo();
  }, [gerarSegredo]);

  const handleCopiarSegredo = async (segredo: string) => {
    try {
      await navigator.clipboard.writeText(segredo);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  if (step.kind === 'gerando') {
    return (
      <section
        className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-4"
        role="status"
        aria-live="polite"
      >
        <header className="space-y-1">
          <h3 className="text-base font-bold text-brand-text-primary">
            Habilitar MFA por aplicativo autenticador
          </h3>
          <p className="text-sm text-brand-text-secondary">
            Gerando segredo e QR Code.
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
            onClick={() => void gerarSegredo()}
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
      <div className="space-y-6">
        <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
          <header className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-accent-light flex items-center justify-center shrink-0">
              <ShieldCheck
                className="w-5 h-5 text-brand-text-accent"
                aria-hidden
              />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-brand-text-primary">
                Escaneie o QR Code
              </h3>
              <p className="text-sm text-brand-text-secondary">
                Abra o seu aplicativo autenticador e escaneie a imagem abaixo.
                Se preferir, use o segredo em texto.
              </p>
            </div>
          </header>

          <div className="flex justify-center">
            <img
              src={`data:image/png;base64,${step.setup.qr_code_base64}`}
              alt="QR Code para configurar o aplicativo autenticador"
              className="w-48 h-48 rounded-xl border border-brand-border bg-white p-2"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-brand-text-primary uppercase tracking-wider">
              Segredo em texto
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 bg-brand-bg-page/60 rounded-xl border border-brand-border text-xs font-mono text-brand-text-primary break-all">
                {step.setup.secret_base32}
              </code>
              <button
                type="button"
                onClick={() =>
                  void handleCopiarSegredo(step.setup.secret_base32)
                }
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-brand-border text-xs font-medium text-brand-text-primary hover:bg-brand-accent-light transition whitespace-nowrap"
              >
                {copiado ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden />
                    Copiar
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-brand-text-secondary">
              Guarde o segredo em local seguro. Ele pode ser necessário caso
              você troque de aparelho.
            </p>
          </div>
        </section>

        <MfaConfirmForm
          challengeId={step.setup.otpauth_url}
          methodLabel="aplicativo autenticador"
          onCancel={onCancel}
          onConfirmed={(codigos) =>
            setStep({ kind: 'mostrando-codigos', codigos })
          }
        />
      </div>
    );
  }

  return (
    <MfaRecoveryCodes
      codes={step.codigos}
      onAcknowledge={onComplete}
    />
  );
};

export default MfaSetupTotp;