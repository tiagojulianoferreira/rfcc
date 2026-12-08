// src/components/layout/DashboardLayout.tsx

/**
 * @file DashboardLayout.tsx
 * @description Layout principal da aplicação com barra lateral e cabeçalho unificado.
 *
 * Inclui:
 * - Navegação por seções (Atendimento, Administrativo, Geral)
 * - aria-current="page" no item ativo
 * - Rótulos acessíveis nos botões de recolher e abrir menu
 * - aria-expanded e aria-haspopup no menu de perfil
 *
 * Tokens visuais:
 * - Fundo de página, cards e bordas vêm de --brand-bg-page, --brand-bg-card e --brand-border
 * - Cor institucional primária usa --brand-primary
 * - Texto pequeno e links usam --brand-accent-strong (contraste AA)
 * - Ícones decorativos e elementos grandes usam --brand-accent
 */

import React, { useState } from 'react';
import { Menu, X, LogOut, ChevronDown } from 'lucide-react';
import { RFCCUser, UserRegistration } from '../../types';
import { getVisibleSections } from '../../config/navigation';
import { Header } from '../Header';
import type { UserRole } from '../../utils/permissions';

interface DashboardLayoutProps {
  children: React.ReactNode;
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  currentUser: RFCCUser;
  onLogout: () => void;
  onOpenDossie?: (
    paciente: UserRegistration,
    tab?: string,
    agendamentoId?: number | null,
  ) => void;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  currentTab,
  setCurrentTab,
  currentUser,
  onLogout,
  onOpenDossie,
}) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const userRole: UserRole = currentUser.role ?? 'receptionist';
  const displayName = currentUser.name ?? currentUser.nome ?? 'Usuária';

  const sections = getVisibleSections(userRole);

  const getInitials = (value: string) =>
    value ? value.substring(0, 2).toUpperCase() : 'US';

  const handleTabChange = (tabKey: string) => {
    setCurrentTab(tabKey);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex h-screen bg-brand-bg-page text-brand-text-primary font-sans selection:bg-brand-accent/20 selection:text-brand-text-accent overflow-hidden">

      {/* Overlay mobile */}
      <div
        className={`fixed inset-0 bg-slate-900/50 z-40 transition-opacity md:hidden ${
          isMobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-brand-bg-card border-r border-brand-border flex flex-col transform transition-all duration-300 ease-in-out md:relative md:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${isSidebarCollapsed ? 'md:w-20' : 'md:w-64'}`}
        aria-label="Menu lateral"
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-brand-border">
          <button
            type="button"
            className={`flex items-center cursor-pointer ${
              isSidebarCollapsed ? 'justify-center w-full' : 'ml-2'
            }`}
            onClick={() => handleTabChange('agendamentos')}
            aria-label="Ir para Agendamentos"
          >
            {isSidebarCollapsed ? (
              <span className="text-xl font-bold text-brand-text-accent">R</span>
            ) : (
              <>
                <span className="text-xl font-bold text-brand-text-accent">RFCC</span>
                <span className="text-xl font-light text-brand-text-secondary ml-1">Gestão</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="p-1.5 rounded-lg text-brand-text-secondary hover:bg-brand-primary-light transition-colors hidden md:block"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            aria-label={isSidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            aria-expanded={!isSidebarCollapsed}
          >
            <Menu size={20} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="md:hidden p-1.5 rounded-lg text-brand-text-secondary hover:bg-brand-primary-light"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-6 hide-scrollbar">
          {sections.map((group, groupIndex) => (
            <div key={group.section}>
              <div
                className={
                  isSidebarCollapsed
                    ? 'px-0 text-center'
                    : `px-6 ${groupIndex === 0 ? 'mb-2' : 'mt-8 mb-2'}`
                }
              >
                {isSidebarCollapsed ? (
                  <div className="w-8 h-px bg-brand-border mx-auto" aria-hidden="true" />
                ) : (
                  <span className="text-xs font-semibold text-brand-text-secondary uppercase tracking-wider">
                    {group.label}
                  </span>
                )}
              </div>

              <nav
                className="space-y-1 px-3"
                aria-label={`Seção ${group.label}`}
              >
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTabChange(item.id)}
                      title={isSidebarCollapsed ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={isSidebarCollapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors group ${
                        isActive
                          ? 'bg-brand-primary-light text-brand-text-accent font-medium'
                          : 'text-brand-text-secondary hover:bg-brand-primary-light hover:text-brand-text-primary'
                      } ${isSidebarCollapsed ? 'justify-center' : ''}`}
                    >
                      <Icon
                        size={20}
                        aria-hidden="true"
                        className={`${
                          isActive ? 'text-brand-text-accent' : 'text-brand-text-secondary'
                        } group-hover:scale-110 transition-transform`}
                      />
                      {!isSidebarCollapsed && <span>{item.label}</span>}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>

      {/* Área principal */}
      <main className="flex-1 flex flex-col min-w-0 bg-brand-bg-page">
        <header className="h-16 sticky top-0 z-10 bg-brand-bg-card/80 backdrop-blur-md border-b border-brand-border flex items-center justify-between px-4 sm:px-6 shrink-0">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="mr-4 p-2 -ml-2 text-brand-text-secondary rounded-lg hover:bg-brand-primary-light md:hidden transition-colors"
              aria-label="Abrir menu"
            >
              <Menu size={24} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 max-w-md mx-4">
            <Header onOpenDossie={onOpenDossie} />
          </div>

          <div className="flex items-center gap-2 sm:gap-4 ml-auto shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsProfileOpen((prev) => !prev)}
                className="flex items-center gap-2 p-1 rounded-full hover:bg-brand-primary-light transition-colors focus:outline-none border border-transparent hover:border-brand-border"
                aria-haspopup="menu"
                aria-expanded={isProfileOpen}
                aria-label="Abrir menu de perfil"
              >
                <div className="h-8 w-8 rounded-full bg-brand-primary-light text-brand-text-accent font-bold flex items-center justify-center text-sm">
                  {getInitials(displayName)}
                </div>
                <div className="hidden md:block text-left mr-1">
                  <span className="block text-sm font-medium text-brand-text-primary leading-tight">
                    {displayName}
                  </span>
                  <span className="block text-[10px] text-brand-text-secondary font-mono">
                    {userRole}
                  </span>
                </div>
                <ChevronDown
                  size={16}
                  className="text-brand-text-secondary hidden sm:block"
                  aria-hidden="true"
                />
              </button>

              {isProfileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setIsProfileOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    className="absolute right-0 mt-2 w-56 bg-brand-bg-card rounded-xl shadow-xl border border-brand-border py-1 z-20"
                    role="menu"
                    aria-label="Menu de perfil"
                  >
                    <div className="px-4 py-3 border-b border-brand-border">
                      <p className="text-sm text-brand-text-primary font-bold truncate">
                        {displayName}
                      </p>
                      <p className="text-xs text-brand-text-secondary capitalize mt-0.5">
                        {userRole}
                      </p>
                    </div>
                    <div className="border-t border-brand-border py-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={onLogout}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors font-medium"
                      >
                        <LogOut size={16} className="text-red-500" aria-hidden="true" />
                        Sair da conta
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto w-full h-full">{children}</div>
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;