// src/components/modals/DossiePacienteModal/DossieTabs.tsx

import React from 'react';
import { Stethoscope, Activity, Calendar, User } from 'lucide-react';
import { DossierTab } from './types';

interface DossieTabsProps {
  activeTab: DossierTab;
  setActiveTab: (tab: DossierTab) => void;
  isClinico: boolean;
}

interface TabConfig {
  id: DossierTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  clinico: boolean;
}

const TABS: TabConfig[] = [
  { id: 'atendimento', label: 'Atendimento', icon: Stethoscope, clinico: true },
  { id: 'laudos', label: 'Laudos', icon: Activity, clinico: true },
  { id: 'agendamentos', label: 'Agendamentos', icon: Calendar, clinico: true },
  { id: 'cadastral', label: 'Cadastro', icon: User, clinico: false },
];

export const DossieTabs: React.FC<DossieTabsProps> = ({
  activeTab,
  setActiveTab,
  isClinico,
}) => {
  return (
    <div
      className="flex border-b border-brand-border bg-brand-bg-card px-6 overflow-x-auto shrink-0 gap-2"
      role="tablist"
      aria-label="Seções do dossiê"
    >
      {TABS.filter((tab) => !tab.clinico || isClinico).map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => setActiveTab(tab.id)}
            className={`px-6 py-4 text-sm font-bold flex items-center gap-2 border-b-2 transition cursor-pointer whitespace-nowrap ${
              isActive
                ? 'border-brand-accent-strong text-brand-text-accent bg-brand-accent-light/50'
                : 'border-transparent text-brand-text-secondary hover:text-brand-text-primary hover:bg-brand-primary-light'
            }`}
          >
            <Icon className="w-4 h-4" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};