// src/utils/masks.ts

/**
 * Utilitários de Formatação e Máscaras de Entrada
 */

// ============================================================================
// MÁSCARA DE CPF
// ============================================================================

/**
 * Formata um CPF no padrão 000.000.000-00
 * @param value - CPF com ou sem formatação
 * @returns CPF formatado
 */
export const maskCpf = (value: string): string => {
  if (!value) return '';
  
  // Remove tudo que não é número
  const clean = value.replace(/\D/g, '');
  
  // Aplica a máscara progressivamente
  if (clean.length <= 3) {
    return clean;
  }
  if (clean.length <= 6) {
    return `${clean.slice(0, 3)}.${clean.slice(3)}`;
  }
  if (clean.length <= 9) {
    return `${clean.slice(0, 3)}.${clean.slice(3, 6)}.${clean.slice(6)}`;
  }
  return `${clean.slice(0, 3)}.${clean.slice(3, 6)}.${clean.slice(6, 9)}-${clean.slice(9, 11)}`;
};

// ============================================================================
// MÁSCARA DE CEP
// ============================================================================

/**
 * Formata um CEP no padrão 00000-000
 * @param value - CEP com ou sem formatação
 * @returns CEP formatado
 */
export const maskCEP = (value: string): string => {
  if (!value) return '';
  const clean = value.replace(/\D/g, '');
  if (clean.length <= 5) {
    return clean;
  }
  return `${clean.slice(0, 5)}-${clean.slice(5, 8)}`;
};

// ============================================================================
// MÁSCARA DE TELEFONE
// ============================================================================

/**
 * Formata um telefone no padrão (00) 0000-0000 ou (00) 00000-0000
 * @param value - Telefone com ou sem formatação
 * @returns Telefone formatado
 */
export const maskPhone = (value: string): string => {
  if (!value) return '';
  const clean = value.replace(/\D/g, '');
  
  if (clean.length <= 10) {
    // Telefone fixo: (00) 0000-0000
    if (clean.length <= 2) {
      return clean.length > 0 ? `(${clean}` : '';
    }
    if (clean.length <= 6) {
      return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    }
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6, 10)}`;
  } else {
    // Celular: (00) 00000-0000
    if (clean.length <= 2) {
      return clean.length > 0 ? `(${clean}` : '';
    }
    if (clean.length <= 7) {
      return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    }
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7, 11)}`;
  }
};

// ============================================================================
// MÁSCARA DE DATA
// ============================================================================

/**
 * Formata uma data no padrão DD/MM/YYYY
 * @param value - Data com ou sem formatação
 * @returns Data formatada
 */
export const maskDate = (value: string): string => {
  if (!value) return '';
  const clean = value.replace(/\D/g, '');
  
  if (clean.length <= 2) {
    return clean;
  }
  if (clean.length <= 4) {
    return `${clean.slice(0, 2)}/${clean.slice(2)}`;
  }
  return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 8)}`;
};

// ============================================================================
// MÁSCARA DE CNS (Cartão Nacional de Saúde)
// ============================================================================

/**
 * Formata um CNS no padrão 000 0000 0000 0000
 * @param value - CNS com ou sem formatação
 * @returns CNS formatado
 */
export const maskCNS = (value: string): string => {
  if (!value) return '';
  const clean = value.replace(/\D/g, '');
  
  if (clean.length <= 3) {
    return clean;
  }
  if (clean.length <= 7) {
    return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  }
  if (clean.length <= 11) {
    return `${clean.slice(0, 3)} ${clean.slice(3, 7)} ${clean.slice(7)}`;
  }
  return `${clean.slice(0, 3)} ${clean.slice(3, 7)} ${clean.slice(7, 11)} ${clean.slice(11, 15)}`;
};

// ============================================================================
// UTILITÁRIOS DE FORMATAÇÃO
// ============================================================================

/**
 * Converte string de data para formato YYYY-MM-DD (input date)
 * @param dateStr - Data em qualquer formato
 * @returns Data no formato YYYY-MM-DD ou string vazia
 */
export const formatToDateInput = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  
  // Se já está no formato YYYY-MM-DD, retorna
  if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return dateStr;
  }
  
  // Se tem 'T' (ISO), pega apenas a data
  if (dateStr.includes('T')) {
    return dateStr.split('T')[0];
  }
  
  // Tenta parsear a data
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  return dateStr.slice(0, 10);
};

/**
 * Formata uma data ISO para exibição em português
 * @param dateStr - Data no formato ISO (YYYY-MM-DD)
 * @param withWeekday - Inclui o dia da semana
 * @returns Data formatada (ex: "15 de maio de 2026")
 */
export const formatDateDisplay = (dateStr?: string | null, withWeekday = true): string => {
  if (!dateStr) return '';
  
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    ...(withWeekday && { weekday: 'long' }),
  };
  
  return date.toLocaleDateString('pt-BR', options);
};

/**
 * Formata uma hora para exibição (HH:mm)
 * @param timeStr - Hora no formato HH:mm:ss ou HH:mm
 * @returns Hora formatada (HH:mm)
 */
export const formatTimeDisplay = (timeStr?: string | null): string => {
  if (!timeStr) return '--:--';
  return timeStr.slice(0, 5);
};

// ============================================================================
// CONSULTA DE ENDEREÇO POR CEP (ViaCEP)
// ============================================================================

interface CepAddress {
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;
  complemento?: string;
}

/**
 * Busca endereço pelo CEP usando a API ViaCEP
 * @param cep - CEP com ou sem formatação
 * @returns Dados do endereço ou null
 */
export const fetchCepAddress = async (cep: string): Promise<CepAddress | null> => {
  const cleanCep = cep.replace(/\D/g, '');
  if (cleanCep.length !== 8) return null;

  try {
    const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
    const data = await res.json();
    if (data.erro) return null;
    return {
      rua: data.logradouro || '',
      bairro: data.bairro || '',
      cidade: data.localidade || '',
      estado: data.uf || '',
      complemento: data.complemento || '',
    };
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("[CEP] Erro na busca do CEP:", err);
    }
    return null;
  }
};

// ============================================================================
// EXPORTAÇÃO DE TUDO PARA FACILITAR IMPORTAÇÕES
// ============================================================================

export default {
  maskCpf,
  maskCEP,
  maskPhone,
  maskDate,
  maskCNS,
  formatToDateInput,
  formatDateDisplay,
  formatTimeDisplay,
  fetchCepAddress,
};