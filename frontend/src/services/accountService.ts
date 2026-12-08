// src/services/accountService.ts

/**
 * @file accountService.ts
 * @description Fachada fina sobre os métodos de conta do apiService.
 *
 * Centraliza as chamadas de autoatendimento e converte ApiError em
 * mensagens de erro amigáveis em português.
 */

import { apiService, ApiError } from './api';
import { RFCCUser } from '../types';

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

export const accountService = {
  async getProfile(): Promise<RFCCUser> {
    return apiService.getAccountProfile();
  },

  async updateProfile(nome: string): Promise<RFCCUser> {
    return apiService.updateAccountProfile(nome);
  },

  async changePassword(senhaAtual: string, novaSenha: string): Promise<void> {
    return apiService.changeAccountPassword(senhaAtual, novaSenha);
  },

  async requestEmailChange(
    novoEmail: string,
    senha: string,
  ): Promise<{ change_id: string }> {
    return apiService.requestEmailChange(novoEmail, senha);
  },

  async confirmEmailChange(
    changeId: string,
    codigoAtual: string,
    codigoNovo: string,
  ): Promise<RFCCUser> {
    return apiService.confirmEmailChange(changeId, codigoAtual, codigoNovo);
  },
};

export { messageFromError as accountErrorMessage };