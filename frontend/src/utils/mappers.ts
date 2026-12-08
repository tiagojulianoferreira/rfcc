/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Appointment, UserRegistration } from '../types';

/**
 * Sanitiza IDs garantindo retorno numérico limpo para chamadas de API
 */
export const cleanId = (id?: string | number | null): number => {
  if (!id) return 0;
  return parseInt(String(id).replace(/\D/g, '')) || 0;
};

/**
 * HELPER: Mapeia nomes legados de abas para o novo padrão de 3 abas
 */
export const normalizeTab = (tab?: string): 'atendimento' | 'laudos' | 'cadastral' => {
  if (tab === 'prontuario' || tab === 'agendamentos') return 'atendimento';
  if (tab === 'exames') return 'laudos';
  if (tab === 'laudos' || tab === 'cadastral') return tab;
  return 'atendimento';
};

/**
 * Converte um objeto de Agendamento da Fila em um UserRegistration seguro
 * para abertura direta no Dossiê Único
 */
export const mapAppointmentToPatient = (apt: Appointment): UserRegistration => {
  // Captura o ID real do paciente vindo do backend (paciente_id ou patient_id)
  // Caso não exista, utiliza o apt.id como fallback
  const realPatientId = 
    (apt as any).paciente_id || 
    (apt as any).patient_id || 
    (apt as any).pacienteId || 
    apt.id;

  return {
    id: String(realPatientId),
    cns: '',
    name: apt.name ?? 'Paciente não identificada',
    phone: apt.phone ?? '',
    whatsapp: apt.phone ?? '',
    email: '',
    birthDate: apt.birthDate ?? '',
    age: 0,
    cpf: apt.cpf ?? '',
    gender: '',
    address: '',
    neighborhood: '',
    city: '',
    state: '',
    cep: '',
    number: '',
    complement: '',
    nationality: 'Brasileira',
    occupation: '',
    maritalStatus: '',
    education: '',
    medicalHistory: '',
    medications: '',
    menopause: '',
    therapy: '',
    physiotherapy: '',
    nutritionalSupport: '',
    observations: '',
    createdAt: new Date().toISOString(),
    registrationDate: new Date().toISOString(),
    isPartial: true
  };
};