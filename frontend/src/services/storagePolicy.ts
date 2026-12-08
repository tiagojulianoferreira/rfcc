// src/services/storagePolicy.ts

/**
 * Política de armazenamento local do frontend.
 *
 * Dados clínicos, operacionais e de sessão não podem ser persistidos no navegador.
 * Preferências visuais são tratadas pelos contextos correspondentes.
 */
export const FORBIDDEN_STORAGE_KEYS = [
  'rfcc_appointments',
  'rfcc_registrations',
  'rfcc_patients',
  'rfcc_actions',
  'rfcc_donations',
  'rfcc_completed_count',
  '@LigaAuth:user',
  '@LigaAuth:token',
] as const;

export function clearLegacyBrowserData(): void {
  if (typeof window === 'undefined') return;

  for (const key of FORBIDDEN_STORAGE_KEYS) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  }
}