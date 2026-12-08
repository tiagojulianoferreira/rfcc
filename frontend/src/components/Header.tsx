// src/components/Header.tsx

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Search, Loader2, User, X } from 'lucide-react';
import { UserRegistration } from '../types';
import { usePatientSearch } from '../hooks/usePatientSearch';
import { Alert } from './ui/FeedbackStates';
import type { DossierTab } from './modals/DossiePacienteModal/types';

interface HeaderProps {
  onOpenDossie?: (
    paciente: UserRegistration,
    tab?: DossierTab,
    agendamentoId?: number | null,
  ) => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenDossie }) => {
  const {
    query,
    setQuery,
    results: searchResults,
    isSearching,
    searchError,
    reloadPatients,
    showResults: showSearchResults,
    setShowResults: setShowSearchResults,
    clearSearch,
    inputRef: searchInputRef,
    searchRef,
  } = usePatientSearch({
    debounceMs: 300,
    minQueryLength: 3,
    maxResults: 8,
    autoFocus: false,
  });

  const handleSelectPatient = (patient: UserRegistration) => {
    clearSearch();
    if (onOpenDossie) {
      onOpenDossie(patient, 'atendimento');
    }
  };

  return (
    <header className="h-16 sticky top-0 z-10 bg-brand-bg-card/80 backdrop-blur-md border-b border-brand-border flex items-center px-4 sm:px-6 shrink-0">
      <div className="relative w-full max-w-md mx-auto" ref={searchRef}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (query.length >= 3 && searchResults.length > 0) {
                setShowSearchResults(true);
              }
            }}
            placeholder="Buscar paciente por nome ou CPF"
            className="w-full pl-10 pr-10 py-2 text-sm rounded-xl border border-brand-border bg-brand-primary-light focus:bg-brand-bg-card focus:border-brand-accent-strong focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/20 transition-colors text-brand-text-primary placeholder:text-brand-text-secondary"
          />
          {isSearching && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary animate-spin" aria-hidden="true" />
          )}
          {query.length > 0 && !isSearching && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-text-secondary hover:text-brand-text-primary transition-colors"
              aria-label="Limpar busca"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {searchError && (
          <div className="absolute top-full left-0 right-0 mt-1 z-50">
            <Alert
              variant="error"
              title="Busca de pacientes indisponível"
              onRetry={reloadPatients}
            >
              {searchError}
            </Alert>
          </div>
        )}

        {showSearchResults && searchResults.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-brand-bg-card rounded-xl border border-brand-border shadow-lg z-50 max-h-80 overflow-y-auto py-1">
            <div className="px-3 py-1.5 text-[10px] font-medium text-brand-text-secondary border-b border-brand-border">
              {searchResults.length} paciente(s) encontrado(s)
            </div>
            {searchResults.map((patient) => (
              <button
                key={patient.id}
                type="button"
                onClick={() => handleSelectPatient(patient)}
                className="w-full text-left px-3 py-2.5 hover:bg-brand-primary-light transition-colors border-b border-brand-border last:border-0 flex items-center gap-3"
              >
                <div className="w-8 h-8 rounded-full bg-brand-accent/10 flex items-center justify-center text-brand-text-accent font-bold text-xs shrink-0">
                  {patient.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-brand-text-primary truncate">{patient.name}</p>
                  <p className="text-xs text-brand-text-secondary font-mono">
                    CPF: {patient.cpf}
                    {patient.phone && <span className="ml-2">• {patient.phone}</span>}
                  </p>
                </div>
                {patient.isPartial && (
                  <span className="text-[10px] font-medium bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full whitespace-nowrap">
                    Pré-cadastro
                  </span>
                )}
                <span className="text-[10px] text-brand-text-accent font-medium whitespace-nowrap">
                  Abrir
                </span>
              </button>
            ))}
          </div>
        )}

        {showSearchResults && searchResults.length === 0 && query.length >= 3 && !isSearching && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-brand-bg-card rounded-xl border border-brand-border shadow-lg z-50 p-4 text-center">
            <User className="w-8 h-8 text-brand-text-secondary mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm text-brand-text-secondary">Nenhum paciente encontrado</p>
            <p className="text-xs text-brand-text-secondary mt-0.5 opacity-80">
              Verifique o nome ou CPF digitado
            </p>
          </div>
        )}
      </div>

      <div className="hidden sm:block text-[10px] text-brand-text-secondary font-mono ml-3 shrink-0 opacity-70">
        <kbd className="px-1.5 py-0.5 bg-brand-primary-light rounded border border-brand-border text-[9px] font-mono text-brand-text-secondary">
          Ctrl K
        </kbd>
      </div>
    </header>
  );
};

export default Header;