// src/services/mfaService.ts

/**
 * @file mfaService.ts
 * @description Fachada fina sobre os métodos de MFA do apiService.
 *
 * Centraliza as chamadas de MFA e converte ApiError em mensagens de
 * erro amigáveis em português. Os componentes consomem estas funções
 * em vez do apiService diretamente, mantendo a interface estável.
 */

import { apiService, ApiError } from './api';
import {
  MfaStatus,
  MfaEnableResponse,
  MfaConfirmResponse,
  MfaRecoveryRegenerateResponse,
  MfaGoogleLinkResponse,
  MfaMethod,
} from '../types';

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

export const mfaService = {
  async getStatus(): Promise<MfaStatus> {
    return apiService.getMfaStatus();
  },

  async enable(method: MfaMethod): Promise<MfaEnableResponse> {
    return apiService.enableMfa(method);
  },

  async confirm(codigo: string): Promise<MfaConfirmResponse> {
    return apiService.confirmMfa(codigo);
  },

  async disable(senha: string, codigo: string): Promise<void> {
    return apiService.disableMfa(senha, codigo);
  },

  async regenerateRecoveryCodes(senha: string): Promise<MfaRecoveryRegenerateResponse> {
    return apiService.regenerateRecoveryCodes(senha);
  },

  async linkGoogle(idToken: string): Promise<MfaGoogleLinkResponse> {
    return apiService.linkGoogle(idToken);
  },

  async unlinkGoogle(senha: string): Promise<void> {
    return apiService.unlinkGoogle(senha);
  },
};

export { messageFromError as mfaErrorMessage };