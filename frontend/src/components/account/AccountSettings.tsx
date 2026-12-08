// src/components/account/AccountSettings.tsx

/**
 * @file AccountSettings.tsx
 * @description Container das telas de autoatendimento do usuário.
 *
 * Abas:
 * - Perfil: nome.
 * - Segurança: MFA e vínculo Google.
 * - Conta: senha e e-mail.
 *
 * O componente mantém o estado da aba ativa localmente. Cada aba
 * renderiza seu painel específico. Os painéis são responsáveis por
 * suas próprias chamadas de API e estados de carregamento.
 */

import React, { useState } from 'react';
import { User, Shield, KeyRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MfaSettingsPanel } from '../mfa/MfaSettingsPanel';
import { ProfileForm } from './ProfileForm';
import { PasswordForm } from './PasswordForm';
import { EmailChangeForm } from './EmailChangeForm';

type TabId = 'perfil' | 'seguranca' | 'conta';

interface Tab {
  id: TabId;
  label: string;
  icon: LucideIcon;
}

const TABS: Tab[] = [
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'seguranca', label: 'Segurança', icon: Shield },
  { id: 'conta', label: 'Conta', icon: KeyRound },
];

export const AccountSettings: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('perfil');

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold text-brand-primary">
          Minha conta
        </h1>
        <p className="text-sm text-brand-text-secondary">
          Gerencie seus dados cadastrais, segurança e credenciais.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Seções da conta"
        className="flex flex-wrap gap-2 border-b border-brand-border"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`tab-panel-${tab.id}`}
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 -mb-px border-b-2 text-sm font-medium transition ${
                isActive
                  ? 'border-brand-accent-strong text-brand-text-accent'
                  : 'border-transparent text-brand-text-secondary hover:text-brand-text-primary'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden />
              {tab.label}
            </button>
          );
        })}
      </div>

      <section
        role="tabpanel"
        id={`tab-panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className="space-y-4"
      >
        {activeTab === 'perfil' && <ProfileForm />}
        {activeTab === 'seguranca' && <MfaSettingsPanel />}
        {activeTab === 'conta' && (
          <div className="space-y-6">
            <PasswordForm />
            <EmailChangeForm />
          </div>
        )}
      </section>
    </div>
  );
};

export default AccountSettings;