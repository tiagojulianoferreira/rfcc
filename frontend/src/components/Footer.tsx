/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldCheck, Lock } from 'lucide-react';

interface FooterProps {
  setCurrentTab?: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ setCurrentTab }) => {
  return (
    <footer className="bg-brand-bg-card text-brand-text-secondary border-t border-brand-border py-6 px-4 sm:px-6 lg:px-8 mt-auto font-sans">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-semibold uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span className="text-brand-text-accent font-extrabold text-sm tracking-wider">
              SGA RFCC
            </span>
            <span className="text-brand-border" aria-hidden="true">|</span>
            <span className="text-[10px] text-brand-text-secondary opacity-80">
              Sistema de Gestão Ambulatorial Integrado
            </span>
          </div>

          <div className="flex items-center gap-6 text-[10px] font-mono">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <span>Conformidade LGPD Ativa</span>
            </span>
            <span className="flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
              <span>Canal Criptografado SSL</span>
            </span>
          </div>
        </div>

        <div className="text-brand-text-secondary mt-4 pt-4 border-t border-brand-border font-mono text-[9px] flex flex-col sm:flex-row justify-between items-center gap-3">
          <span>
            © {new Date().getFullYear()} Rede Feminina de Combate ao Câncer (RFCC) - Tubarão SC.
          </span>
          {setCurrentTab && (
            <button
              onClick={() => setCurrentTab('apresentacao')}
              className="text-brand-text-secondary hover:text-brand-primary transition-colors cursor-pointer text-[10px] font-sans hover:underline"
            >
              Sobre o Projeto
            </button>
          )}
        </div>
      </div>
    </footer>
  );
};

export default Footer;