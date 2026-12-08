// src/components/account/ProfileForm.tsx

/**
 * @file ProfileForm.tsx
 * @description Edição do próprio nome.
 *
 * Fluxo:
 * 1. Ao montar, chama GET /api/account/profile.
 * 2. Preenche o campo com o nome atual.
 * 3. Ao enviar, chama PATCH /api/account/profile com o novo nome.
 * 4. Exibe sucesso ou mensagem de erro do backend.
 *
 * Campos administrativos como `perfil`, `ativo` e `pode_login` não são
 * editáveis por este formulário. O backend rejeita qualquer tentativa
 * de alterá-los via esse endpoint.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, Loader2, User } from 'lucide-react';
import { accountService, accountErrorMessage } from '../../services/accountService';
import { useSession } from '../../context/AuthContext';
import { normalizeRFCCUser } from '../../types';

export const ProfileForm: React.FC = () => {
  const { setAuthenticatedUser } = useSession();
  const [nome, setNome] = useState('');
  const [nomeOriginal, setNomeOriginal] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const carregarPerfil = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const usuario = await accountService.getProfile();
      const nomeAtual = usuario.name ?? usuario.nome ?? '';
      setNome(nomeAtual);
      setNomeOriginal(nomeAtual);
    } catch (error) {
      setErrorMessage(
        accountErrorMessage(error, 'Não foi possível carregar o perfil.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregarPerfil();
  }, [carregarPerfil]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalizado = nome.trim();
    if (!normalizado) {
      setErrorMessage('O nome não pode ficar em branco.');
      return;
    }
    if (normalizado === nomeOriginal) {
      setSuccessMessage('Nenhuma alteração a salvar.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const usuario = await accountService.updateProfile(normalizado);
      const nomeAtualizado = usuario.name ?? usuario.nome ?? normalizado;
      setNome(nomeAtualizado);
      setNomeOriginal(nomeAtualizado);
      setSuccessMessage('Perfil atualizado com sucesso.');
      const normalizadoUser = normalizeRFCCUser(usuario);
      if (normalizadoUser) setAuthenticatedUser(normalizadoUser);
    } catch (error) {
      setErrorMessage(
        accountErrorMessage(error, 'Não foi possível atualizar o perfil.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <section
        className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-4"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 text-sm text-brand-text-secondary">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
          Carregando perfil...
        </div>
      </section>
    );
  }

  return (
    <section className="bg-brand-bg-card border border-brand-border rounded-2xl p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-accent-light flex items-center justify-center shrink-0">
          <User className="w-5 h-5 text-brand-text-accent" aria-hidden />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-brand-text-primary">Perfil</h2>
          <p className="text-sm text-brand-text-secondary">
            Altere o seu nome de exibição. Outros campos cadastrais são
            gerenciados pela Coordenadora.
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
            htmlFor="profile-name"
            className="text-xs font-bold text-brand-text-primary uppercase tracking-wider"
          >
            Nome completo
          </label>
          <input
            id="profile-name"
            type="text"
            autoComplete="name"
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            disabled={isSubmitting}
            maxLength={100}
            className="w-full px-4 py-3 bg-brand-bg-page/60 text-brand-text-primary rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 outline-none"
          />
        </div>

        <div>
          <button
            type="submit"
            disabled={isSubmitting || !nome.trim()}
            className="px-5 py-2.5 rounded-xl bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold transition disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {isSubmitting && (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            )}
            {isSubmitting ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </div>
      </form>
    </section>
  );
};

export default ProfileForm;