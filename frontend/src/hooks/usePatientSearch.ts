// src/hooks/usePatientSearch.ts

/**
 * @file usePatientSearch.ts
 * @description Busca server-side de pacientes com debounce e limite de resultados.
 * Compatível com resposta paginada ({ items: [...] }) e com o formato legado ([...]).
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { UserRegistration } from '../types';
import { usePatients } from '../context/PatientsContext';
import type { PatientPage } from '../services/api';

/** Resposta aceita do backend (paginada ou legada). */
export type PatientsSearchResponse = PatientPage | UserRegistration[];

/**
 * Normaliza a resposta do backend para uma lista de pacientes.
 * Aceita `{ items: [...] }` (novo) ou `[...]` (legado).
 */
const normalizeSearchResponse = (
  response: PatientsSearchResponse | null | undefined,
  maxResults: number,
): UserRegistration[] => {
  if (!response) return [];

  if (Array.isArray(response)) {
    return response.slice(0, maxResults);
  }

  const items = Array.isArray(response.items) ? response.items : [];
  return items.slice(0, maxResults);
};

interface UsePatientSearchOptions {
  debounceMs?: number;
  minQueryLength?: number;
  maxResults?: number;
  autoFocus?: boolean;
}

interface UsePatientSearchReturn {
  query: string;
  setQuery: (query: string) => void;
  results: UserRegistration[];
  isSearching: boolean;
  isLoadingPatients: boolean;
  searchError: string | null;
  reloadPatients: () => Promise<void>;
  showResults: boolean;
  setShowResults: (show: boolean) => void;
  clearSearch: () => void;
  selectPatient: (patient: UserRegistration) => void;
  selectedPatient: UserRegistration | null;
  inputRef: React.RefObject<HTMLInputElement>;
  searchRef: React.RefObject<HTMLDivElement>;
}

export const usePatientSearch = (
  options: UsePatientSearchOptions = {},
): UsePatientSearchReturn => {
  const {
    debounceMs = 300,
    minQueryLength = 3,
    maxResults = 10,
    autoFocus = true,
  } = options;
  const {
    isLoading,
    error,
    refreshPatients,
    searchPatients,
  } = usePatients();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserRegistration[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<UserRegistration | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSequence = useRef(0);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const performSearch = useCallback((searchTerm: string) => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    const trimmedQuery = searchTerm.trim();
    if (!trimmedQuery || trimmedQuery.length < minQueryLength) {
      searchSequence.current += 1;
      setResults([]);
      setShowResults(false);
      setIsSearching(false);
      return;
    }

    const sequence = ++searchSequence.current;
    setIsSearching(true);
    searchTimeout.current = setTimeout(() => {
      void searchPatients(trimmedQuery, maxResults)
        .then((response: PatientsSearchResponse) => {
          if (sequence !== searchSequence.current) return;
          const items = normalizeSearchResponse(response, maxResults);
          setResults(items);
          setShowResults(items.length > 0);
        })
        .catch((err) => {
          if (sequence !== searchSequence.current) return;
          console.error('[usePatientSearch] falha na busca', err);
          setResults([]);
          setShowResults(false);
        })
        .finally(() => {
          if (sequence === searchSequence.current) setIsSearching(false);
        });
    }, debounceMs);
  }, [debounceMs, maxResults, minQueryLength, searchPatients]);

  useEffect(() => {
    performSearch(query);
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [query, performSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
      if (event.key === 'Escape') {
        setShowResults(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const clearSearch = useCallback(() => {
    searchSequence.current += 1;
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    setQuery('');
    setResults([]);
    setIsSearching(false);
    setShowResults(false);
    setSelectedPatient(null);
    inputRef.current?.focus();
  }, []);

  const selectPatient = useCallback((patient: UserRegistration) => {
    searchSequence.current += 1;
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    setSelectedPatient(patient);
    setQuery(patient.name);
    setResults([]);
    setIsSearching(false);
    setShowResults(false);
  }, []);

  return {
    query,
    setQuery,
    results,
    isSearching,
    isLoadingPatients: isLoading,
    searchError: error,
    reloadPatients: refreshPatients,
    showResults,
    setShowResults,
    clearSearch,
    selectPatient,
    selectedPatient,
    inputRef,
    searchRef,
  };
};