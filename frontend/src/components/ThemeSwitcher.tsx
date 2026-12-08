// src/components/ThemeSwitcher.tsx

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Palette, Check, ChevronDown } from 'lucide-react';
import { useTheme, ThemePreset } from '../context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';

export const ThemeSwitcher: React.FC = () => {
  const { activeTheme, setTheme, availableThemes } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getProfileColorClass = (theme: ThemePreset) => {
    switch (theme.profile) {
      case 'dark':
        return 'text-indigo-300 bg-indigo-950/60 border border-indigo-800';
      case 'high-contrast':
        return 'text-yellow-300 bg-black border border-yellow-400';
      case 'light':
      default:
        if (theme.id === 'verde-esperanca') {
          return 'text-emerald-700 bg-emerald-50 border border-emerald-200';
        }
        if (theme.id === 'azul-clinico') {
          return 'text-blue-700 bg-blue-50 border border-blue-200';
        }
        if (theme.id === 'rosa-solidario') {
          return 'text-brand-text-accent bg-brand-accent-light border border-brand-accent-border';
        }
        return 'text-brand-text-secondary bg-brand-primary-light border border-brand-border';
    }
  };

  return (
    <div className="relative font-sans text-left" ref={dropdownRef} id="theme-switcher-container">
      <button
        type="button"
        id="theme-switcher-trigger"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-brand-primary-light hover:bg-brand-accent-light text-brand-text-secondary hover:text-brand-text-primary border border-brand-border cursor-pointer transition-all duration-150 select-none shrink-0"
        title={`Tema Visual: ${activeTheme.name}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Escolher tema visual"
      >
        <Palette className="w-3.5 h-3.5 text-brand-text-secondary" aria-hidden="true" />
        <span className="font-sans font-extrabold uppercase text-[9px] tracking-wider flex items-center gap-1">
          <span aria-hidden="true">{activeTheme.emoji}</span>
          <span className="hidden sm:inline-block max-w-16 truncate">
            {activeTheme.name.split(' ')[0]}
          </span>
        </span>
        <ChevronDown className="w-2.5 h-2.5 text-brand-text-secondary shrink-0" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-72 bg-brand-bg-card rounded-2xl border border-brand-border shadow-xl z-50 overflow-hidden"
            role="menu"
            aria-label="Escolha o perfil visual"
          >
            <div className="p-4 border-b border-brand-border bg-brand-primary-light">
              <h4 className="text-xs font-bold text-brand-text-primary flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-brand-text-secondary" aria-hidden="true" />
                <span>Escolha o Perfil Visual</span>
              </h4>
              <p className="text-[10px] text-brand-text-secondary font-sans mt-0.5 leading-relaxed">
                Ajuste cores para maior conforto visual, acessibilidade ou preferência pessoal.
              </p>
            </div>

            <div className="p-2 space-y-1 max-h-80 overflow-y-auto">
              {availableThemes.map((theme) => {
                const isSelected = theme.id === activeTheme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setTheme(theme.id);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl transition flex gap-3 items-start cursor-pointer hover:bg-brand-primary-light relative border ${
                      isSelected ? 'bg-brand-primary-light border-brand-border' : 'border-transparent'
                    }`}
                  >
                    <div className="flex flex-col items-center justify-center shrink-0 mt-0.5">
                      <span className="text-xl leading-none" aria-hidden="true">{theme.emoji}</span>
                      <span
                        className={`text-[8px] font-bold uppercase font-mono px-1 py-0.5 rounded-sm mt-1 leading-none ${getProfileColorClass(theme)}`}
                      >
                        {theme.profile.replace('-', ' ')}
                      </span>
                    </div>

                    <div className="flex-grow min-w-0 pr-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-brand-text-primary truncate">
                          {theme.name}
                        </span>
                      </div>
                      <p className="text-[10px] text-brand-text-secondary font-sans leading-normal mt-0.5 whitespace-normal">
                        {theme.description}
                      </p>
                    </div>

                    {isSelected && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                        <Check className="w-3.5 h-3.5 font-bold" aria-hidden="true" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="px-4 py-2.5 border-t border-brand-border bg-brand-primary-light text-[10px] text-brand-text-secondary font-mono flex justify-between">
              <span>Modo Persistente</span>
              <span className="text-emerald-700 font-bold uppercase font-sans">Ativo</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ThemeSwitcher;