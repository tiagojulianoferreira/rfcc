import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { useSession } from '../context/AuthContext';
import { RFCCUser } from '../types';

interface MfaVerificationScreenProps {
  onLoginSuccess: (user: RFCCUser) => void;
}

export const MfaVerificationScreen: React.FC<MfaVerificationScreenProps> = ({ onLoginSuccess }) => {
  const {
    mfaChallenge,
    verifyMfaCode,
    useMfaRecoveryCode,
    cancelMfa,
  } = useSession();
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!mfaChallenge) return null;

  const submitCode = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedCode = code.trim();
    if (!normalizedCode) {
      setErrorMessage('Informe o código para continuar.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const user = useRecovery
        ? await useMfaRecoveryCode(normalizedCode)
        : await verifyMfaCode(normalizedCode);
      onLoginSuccess(user);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Código inválido ou expirado.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-brand-bg-page flex items-center justify-center p-4">
      <section
        className="w-full max-w-md bg-brand-bg-card border border-brand-border rounded-2xl shadow-xl p-6 md:p-8"
        aria-labelledby="mfa-title"
      >
        <div className="flex flex-col items-center text-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-brand-accent-light flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-brand-text-accent" aria-hidden="true" />
          </div>
          <h1 id="mfa-title" className="text-xl font-extrabold text-brand-primary">
            Verificação em duas etapas
          </h1>
          <p className="text-sm text-brand-text-secondary leading-relaxed">
            {useRecovery
              ? 'Informe um dos seus códigos de recuperação.'
              : mfaChallenge.method === 'totp'
                ? 'Informe o código exibido no seu aplicativo autenticador.'
                : 'Informe o código enviado para o seu e-mail.'}
          </p>
        </div>

        <form onSubmit={submitCode} className="space-y-5" noValidate>
          {errorMessage && (
            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-start gap-2" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="mfa-code" className="text-xs font-bold text-brand-text-primary uppercase tracking-wider">
              {useRecovery ? 'Código de recuperação' : 'Código de verificação'}
            </label>
            <input
              id="mfa-code"
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="one-time-code"
              inputMode={useRecovery ? 'text' : 'numeric'}
              autoFocus
              disabled={isSubmitting}
              aria-describedby="mfa-help"
              className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none tracking-widest"
              placeholder={useRecovery ? 'A1B2-C3D4-E5F6' : '000000'}
            />
            <p id="mfa-help" className="text-xs text-brand-text-secondary">
              Nunca compartilhe este código com outra pessoa.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !code.trim()}
            className="w-full py-3 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent font-bold transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? 'Verificando...' : 'Verificar código'}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => {
              setUseRecovery((value) => !value);
              setCode('');
              setErrorMessage(null);
            }}
            className="text-brand-text-accent hover:underline font-medium"
          >
            {useRecovery ? 'Usar código do autenticador/e-mail' : 'Usar código de recuperação'}
          </button>
          <button
            type="button"
            onClick={cancelMfa}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 text-brand-text-secondary hover:text-brand-primary disabled:opacity-50"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Voltar para o login
          </button>
        </div>
      </section>
    </main>
  );
};

export default MfaVerificationScreen;
