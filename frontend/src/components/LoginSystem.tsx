/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @file LoginSystem.tsx
 * @description Tela pública de autenticação.
 *
 * Tokens visuais aplicados:
 * - `bg-brand-bg-page`, `bg-brand-bg-card`, `border-brand-border` para superfícies
 * - `text-brand-text-primary`, `text-brand-text-secondary` para texto
 * - `text-brand-text-accent` (com contraste AA) para o destaque do título
 * - `bg-brand-accent-strong` nos botões com texto branco por cima
 * - `--brand-primary` para a cor institucional
 */

import React, { useState } from 'react';
import { RFCCUser } from '../types';
import { useSession } from '../context/AuthContext';
import { Key, Mail, ChevronRight, AlertCircle, Info, Lock, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Logo } from './Logo';

interface LoginSystemProps {
  onLoginSuccess: (user: RFCCUser) => void;
  onShowAbout: () => void;
}

export const LoginSystem: React.FC<LoginSystemProps> = ({ onLoginSuccess, onShowAbout }) => {
  const { login } = useSession();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!identifier || !password) {
      setErrorMsg('Por favor, preencha todos os campos.');
      return;
    }

    setIsLoading(true);

    try {
      const result = await login(identifier, password);

      if (result.success && 'user' in result) {
        onLoginSuccess(result.user);
        return;
      }

      if (!result.success && 'error' in result) {
        setErrorMsg(result.error);
      }
      // O AuthContext exibirá a tela MFA quando mfaRequired for true.
      setIsLoading(false);
    } catch {
      setErrorMsg('Não foi possível concluir o login. Tente novamente.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-primary/5 via-brand-bg-page to-brand-accent/5 flex flex-col justify-between selection:bg-brand-accent/20 selection:text-brand-text-accent">
      <div className="flex-1 flex flex-col lg:flex-row items-center justify-center p-4 md:p-8 lg:p-12 gap-8 lg:gap-16 max-w-7xl mx-auto w-full">

        {/* Coluna Esquerda - Mensagem Institucional */}
        <div className="w-full lg:w-1/2 space-y-6 text-center lg:text-left max-w-xl">
          <div className="flex justify-center lg:justify-start">
            <Logo className="h-16 md:h-20 w-auto" />
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-brand-primary font-display tracking-tight leading-tight">
              Bem-vinda ao{' '}
              <span className="text-brand-text-accent relative inline-block">
                Sistema RFCC
                <span className="absolute left-0 bottom-1 w-full h-1 bg-brand-accent/20 rounded-full" />
              </span>
            </h1>
            <p className="text-sm md:text-base text-brand-text-secondary leading-relaxed font-sans">
              Gerencie atendimentos, agendamentos e prevenção de forma simples e organizada.
            </p>
            <p className="text-xs text-brand-text-secondary font-medium opacity-80">
              Rede Feminina de Combate ao Câncer · Tubarão/SC
            </p>
          </div>
        </div>

        {/* Coluna Direita - Formulário de Login */}
        <div className="w-full lg:w-96 max-w-md shrink-0">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="bg-brand-bg-card p-6 md:p-8 rounded-2xl shadow-xl border border-brand-border space-y-6"
          >
            <div className="space-y-1 text-center">
              <h3 className="text-xl font-extrabold text-brand-primary font-sans">
                Acesse sua conta
              </h3>
              <p className="text-xs text-brand-text-secondary">
                Informe seu e-mail e senha para continuar
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <AnimatePresence mode="wait">
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3 bg-rose-50 text-rose-700 text-xs font-semibold rounded-xl border border-rose-100 flex items-start gap-2 overflow-hidden"
                    role="alert"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="font-sans leading-snug">{errorMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="text-[11px] font-bold text-brand-text-primary uppercase tracking-wider block"
                >
                  E-mail
                </label>
                <div className="relative">
                  <Mail
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    placeholder="seu-email@rfcc.org"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-brand-bg-page/60 hover:bg-brand-bg-page focus:bg-brand-bg-card text-sm text-brand-text-primary font-medium rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-3 focus:ring-brand-accent-strong/10 transition outline-none font-sans"
                    disabled={isLoading}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="text-[11px] font-bold text-brand-text-primary uppercase tracking-wider block"
                >
                  Senha
                </label>
                <div className="relative">
                  <Key
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-brand-bg-page/60 hover:bg-brand-bg-page focus:bg-brand-bg-card text-sm text-brand-text-primary font-medium rounded-xl border border-brand-border focus:border-brand-accent-strong focus:ring-3 focus:ring-brand-accent-strong/10 transition outline-none font-sans"
                    disabled={isLoading}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent text-sm font-bold uppercase tracking-wider rounded-xl shadow-md shadow-brand-accent-strong/20 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed font-sans mt-2"
              >
                {isLoading ? (
                  <>
                    <span
                      className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"
                      aria-hidden="true"
                    />
                    <span>Entrando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      </div>

      {/* Rodapé */}
      <div className="bg-brand-bg-card border-t border-brand-border py-6 text-center text-xs space-y-2 font-sans flex flex-col items-center">
        <button
          type="button"
          onClick={onShowAbout}
          className="mb-2 px-5 py-2 bg-brand-accent-light hover:bg-brand-accent/10 text-brand-text-accent font-bold uppercase text-[10px] tracking-wider rounded-full border border-brand-accent-border transition flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Info className="w-3.5 h-3.5 text-brand-text-accent" aria-hidden="true" />
          <span>Sobre o Projeto</span>
        </button>

        <p className="text-brand-text-secondary max-w-2xl mx-auto px-4 leading-normal text-[10px]">
          Desenvolvido em parceria com o <strong>IFSC Campus Tubarão</strong>
        </p>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-brand-text-secondary font-medium pt-1 opacity-80">
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3" aria-hidden="true" />
            Conexão Segura
          </span>
          <span className="text-brand-border hidden sm:inline" aria-hidden="true">•</span>
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            LGPD
          </span>
        </div>

        <p className="text-brand-text-secondary text-[10px] font-mono pt-1 opacity-60">
          © {new Date().getFullYear()} RFCC · Todos os direitos reservados
        </p>
      </div>
    </div>
  );
};

export default LoginSystem;
