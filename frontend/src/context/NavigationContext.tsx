// src/context/NavigationContext.tsx

/**
 * @file NavigationContext.tsx
 * @description Contexto de navegação compartilhado entre shells.
 * 
 * Substitui o hook local `useAppNavigation`, que criava uma instância
 * independente por componente. Agora o estado da tab é único.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

export const APP_TAB_IDS = [
  'dashboard',
  'agendamentos',
  'cadastros',
  'relatorios',
  'gestao',
  'especialidades',
  'agendaGestao',
  'usuarios',
  'apresentacao',
  'conta',
] as const;

export type AppTabId = (typeof APP_TAB_IDS)[number];

export function isAppTabId(value: string): value is AppTabId {
  return (APP_TAB_IDS as readonly string[]).includes(value);
}

interface NavigationContextValue {
  currentTab: AppTabId;
  setCurrentTab: (tab: string) => void;
  navigateTo: (tab: string) => void;
}

const NavigationContext = createContext<NavigationContextValue | undefined>(undefined);

interface NavigationProviderProps {
  initialTab?: AppTabId;
  children: React.ReactNode;
}

export const NavigationProvider: React.FC<NavigationProviderProps> = ({
  initialTab = 'agendamentos',
  children,
}) => {
  const [currentTab, setCurrentTabState] = useState<AppTabId>(initialTab);

  const setCurrentTab = useCallback((tab: string) => {
    if (isAppTabId(tab)) setCurrentTabState(tab);
  }, []);

  const value = useMemo<NavigationContextValue>(
    () => ({
      currentTab,
      setCurrentTab,
      navigateTo: setCurrentTab,
    }),
    [currentTab, setCurrentTab],
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
};

export function useAppNavigation(): NavigationContextValue {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useAppNavigation deve ser usado dentro de NavigationProvider.');
  }
  return context;
}