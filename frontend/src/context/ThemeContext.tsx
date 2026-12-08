/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @file ThemeContext.tsx
 * @description Contexto de tema visual.
 *
 * As variáveis gerenciadas aqui usam o prefixo --brand-*. O bloco @theme em
 * index.css publica essas variáveis como --color-brand-* para o Tailwind v4,
 * que gera as classes utilitárias (bg-brand-*, text-brand-*, border-brand-*).
 *
 * Ao sobrescrever --brand-* em runtime, as classes --color-brand-* refletem
 * a mudança automaticamente, porque elas apontam para as primeiras.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const THEME_STORAGE_KEY = 'sga_theme_preference';

export interface ThemeVariables {
  '--brand-primary': string;
  '--brand-primary-hover': string;
  '--brand-primary-light': string;

  '--brand-accent': string;
  '--brand-accent-hover': string;
  '--brand-accent-light': string;
  '--brand-accent-border': string;
  '--brand-accent-strong': string;
  '--brand-accent-strong-hover': string;

  '--brand-bg-page': string;
  '--brand-bg-card': string;

  '--brand-text-primary': string;
  '--brand-text-secondary': string;
  '--brand-text-accent': string;

  '--brand-border': string;
  '--brand-on-accent': string;
}

export interface ThemePreset {
  id: string;
  name: string;
  profile: 'light' | 'dark' | 'high-contrast';
  description: string;
  emoji: string;
  variables: ThemeVariables;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'tema-neutro',
    name: 'Tema Neutro (Claro)',
    profile: 'light',
    description: 'Estética limpa e neutra com tons de cinza suave para máxima sobriedade.',
    emoji: '⚪',
    variables: {
      '--brand-primary': '#475569',
      '--brand-primary-hover': '#334155',
      '--brand-primary-light': 'rgba(100, 116, 139, 0.05)',
      '--brand-accent': '#64748B',
      '--brand-accent-hover': '#475569',
      '--brand-accent-light': '#F8FAFC',
      '--brand-accent-border': '#E2E8F0',
      '--brand-accent-strong': '#475569',
      '--brand-accent-strong-hover': '#334155',
      '--brand-bg-page': '#F8FAFC',
      '--brand-bg-card': '#FFFFFF',
      '--brand-text-primary': '#0F172A',
      '--brand-text-secondary': '#475569',
      '--brand-text-accent': '#475569',
      '--brand-border': '#E2E8F0',
      '--brand-on-accent': '#FFFFFF',
    },
  },
  {
    id: 'rosa-solidario',
    name: 'Rosa Solidário',
    profile: 'light',
    description: 'Estética clássica da RFCC Tubarão com tons de rosa para incentivo ao preventivo.',
    emoji: '🌸',
    variables: {
      '--brand-primary': '#1D2E60',
      '--brand-primary-hover': '#15224A',
      '--brand-primary-light': 'rgba(29, 46, 96, 0.05)',
      '--brand-accent': '#EA4A7A',
      '--brand-accent-hover': '#D0305F',
      '--brand-accent-light': '#FDF8F9',
      '--brand-accent-border': '#FBCFE8',
      '--brand-accent-strong': '#D63E6D',
      '--brand-accent-strong-hover': '#B83058',
      '--brand-bg-page': '#FDF8F9',
      '--brand-bg-card': '#FFFFFF',
      '--brand-text-primary': '#0F172A',
      '--brand-text-secondary': '#475569',
      '--brand-text-accent': '#D63E6D',
      '--brand-border': '#E2E8F0',
      '--brand-on-accent': '#FFFFFF',
    },
  },
  {
    id: 'modo-noturno',
    name: 'Modo Noturno (Escuro)',
    profile: 'dark',
    description: 'Estética com foco noturno refinado para conforto visual em ambientes escuros.',
    emoji: '🌙',
    variables: {
      '--brand-primary': '#3B82F6',
      '--brand-primary-hover': '#60A5FA',
      '--brand-primary-light': 'rgba(59, 130, 246, 0.1)',
      '--brand-accent': '#F472B6',
      '--brand-accent-hover': '#F43F5E',
      '--brand-accent-light': '#1E1B4B',
      '--brand-accent-border': '#374151',
      '--brand-accent-strong': '#F472B6',
      '--brand-accent-strong-hover': '#EC4899',
      '--brand-bg-page': '#0B0F19',
      '--brand-bg-card': '#161E2E',
      '--brand-text-primary': '#F8FAFC',
      '--brand-text-secondary': '#CBD5E1',
      '--brand-text-accent': '#F472B6',
      '--brand-border': '#374151',
      '--brand-on-accent': '#0B0F19',
    },
  },
  {
    id: 'alto-contraste',
    name: 'Alto Contraste',
    profile: 'high-contrast',
    description: 'Design de acessibilidade estrita focado em alta visibilidade e clareza de leitura.',
    emoji: '👁️',
    variables: {
      '--brand-primary': '#FFFF00',
      '--brand-primary-hover': '#FFD700',
      '--brand-primary-light': 'rgba(255, 255, 0, 0.12)',
      '--brand-accent': '#FFFF00',
      '--brand-accent-hover': '#FFD700',
      '--brand-accent-light': '#000000',
      '--brand-accent-border': '#FFFFFF',
      '--brand-accent-strong': '#FFFF00',
      '--brand-accent-strong-hover': '#FFD700',
      '--brand-bg-page': '#000000',
      '--brand-bg-card': '#000000',
      '--brand-text-primary': '#FFFFFF',
      '--brand-text-secondary': '#00FF00',
      '--brand-text-accent': '#FFFF00',
      '--brand-border': '#FFFFFF',
      '--brand-on-accent': '#000000',
    },
  },
  {
    id: 'verde-esperanca',
    name: 'Verde Esperança (Claro)',
    profile: 'light',
    description: 'Tons de menta e floresta que acalmam e remetem ao bem-estar e cura.',
    emoji: '🌿',
    variables: {
      '--brand-primary': '#0F3C28',
      '--brand-primary-hover': '#082518',
      '--brand-primary-light': 'rgba(15, 60, 40, 0.05)',
      '--brand-accent': '#10B981',
      '--brand-accent-hover': '#059669',
      '--brand-accent-light': '#F0FDF4',
      '--brand-accent-border': '#A7F3D0',
      '--brand-accent-strong': '#047857',
      '--brand-accent-strong-hover': '#065F46',
      '--brand-bg-page': '#F0FDF4',
      '--brand-bg-card': '#FFFFFF',
      '--brand-text-primary': '#0F172A',
      '--brand-text-secondary': '#475569',
      '--brand-text-accent': '#047857',
      '--brand-border': '#E2E8F0',
      '--brand-on-accent': '#FFFFFF',
    },
  },
  {
    id: 'azul-clinico',
    name: 'Azul Clínico (Claro)',
    profile: 'light',
    description: 'Visual moderno focado em confiabilidade, fluidez e organização de saúde.',
    emoji: '💎',
    variables: {
      '--brand-primary': '#1E3A8A',
      '--brand-primary-hover': '#172554',
      '--brand-primary-light': 'rgba(30, 58, 138, 0.05)',
      '--brand-accent': '#3B82F6',
      '--brand-accent-hover': '#2563EB',
      '--brand-accent-light': '#EFF6FF',
      '--brand-accent-border': '#BFDBFE',
      '--brand-accent-strong': '#1D4ED8',
      '--brand-accent-strong-hover': '#1E40AF',
      '--brand-bg-page': '#EFF6FF',
      '--brand-bg-card': '#FFFFFF',
      '--brand-text-primary': '#0F172A',
      '--brand-text-secondary': '#475569',
      '--brand-text-accent': '#1D4ED8',
      '--brand-border': '#E2E8F0',
      '--brand-on-accent': '#FFFFFF',
    },
  },
];

interface ThemeContextType {
  activeTheme: ThemePreset;
  setTheme: (id: string) => void;
  availableThemes: ThemePreset[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [activeTheme, setActiveTheme] = useState<ThemePreset>(THEME_PRESETS[1]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const savedId = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!savedId) return;

    const matched = THEME_PRESETS.find((theme) => theme.id === savedId);
    if (matched) {
      setActiveTheme(matched);
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;

    Object.entries(activeTheme.variables).forEach(([property, value]) => {
      root.style.setProperty(property, value);
    });

    if (activeTheme.profile === 'dark') {
      root.classList.add('dark');
      root.classList.remove('high-contrast');
    } else if (activeTheme.profile === 'high-contrast') {
      root.classList.add('dark');
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('dark');
      root.classList.remove('high-contrast');
    }
  }, [activeTheme]);

  const setTheme = useCallback((id: string) => {
    const matched = THEME_PRESETS.find((theme) => theme.id === id);
    if (!matched) return;

    setActiveTheme(matched);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, id);
    }
  }, []);

  const contextValue = useMemo<ThemeContextType>(
    () => ({
      activeTheme,
      setTheme,
      availableThemes: THEME_PRESETS,
    }),
    [activeTheme, setTheme],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme deve ser usado dentro de ThemeProvider.');
  }
  return context;
};