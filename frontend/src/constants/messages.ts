// src/constants/messages.ts

/**
 * Mensagens centralizadas para a aplicação
 * Evita textos genéricos e mantém consistência
 */

export const MESSAGES = {
  // Login
  login: {
    title: 'Bem-vinda ao Sistema RFCC',
    subtitle: 'Gerencie atendimentos e prevenção de forma simples e organizada',
    emailPlaceholder: 'seu-email@rfcc.org',
    passwordPlaceholder: '••••••••••••',
    buttonText: 'Entrar',
    loadingText: 'Entrando...',
    error: 'Credenciais inválidas. Tente novamente.',
  },

  // Agendamento
  appointment: {
    title: 'Agendar atendimento',
    subtitle: 'Preencha os dados da paciente e escolha um horário disponível.',
    patientFormTitle: 'Dados da paciente',
    nameLabel: 'Nome completo',
    namePlaceholder: 'Ex: Maria da Silva',
    cpfLabel: 'CPF',
    cpfPlaceholder: '000.000.000-00',
    phoneLabel: 'Telefone / WhatsApp',
    phonePlaceholder: '(00) 00000-0000',
    specialtyLabel: 'Especialidade',
    noSpecialties: 'Nenhuma especialidade disponível',
    noSlots: 'Nenhum horário disponível',
    success: 'Agendamento realizado com sucesso!',
    error: 'Erro ao realizar agendamento.',
  },

  // Fila de Atendimento
  queue: {
    title: 'Fila de atendimento',
    subtitle: 'Acompanhe as pacientes aguardando atendimento',
    noPatients: 'Nenhuma paciente na fila hoje',
    refresh: 'Atualizar',
    searchPlaceholder: 'Buscar paciente ou CPF',
  },

  // Pacientes
  patients: {
    title: 'Pacientes cadastradas',
    subtitle: 'Consulte e gerencie as fichas das pacientes',
    searchPlaceholder: 'Buscar por nome ou CPF',
    noResults: 'Nenhuma paciente encontrada',
    addButton: 'Nova paciente',
  },

  // Comum
  common: {
    loading: 'Aguarde um momento...',
    saving: 'Salvando...',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    save: 'Salvar',
    close: 'Fechar',
    back: 'Voltar',
    error: 'Ocorreu um erro. Tente novamente.',
    success: 'Operação realizada com sucesso!',
    partial: 'Pré-cadastro',
    complete: 'Cadastro completo',
  },
};