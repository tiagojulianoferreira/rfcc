// src/components/features/AppointmentSystem.tsx

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @file AppointmentSystem.tsx
 * @description Tela de agendamento com formulário de paciente e agenda semanal.
 *
 * Acessibilidade:
 * - Inputs associados a rótulos por htmlFor/id.
 * - Campo de nome implementa padrão combobox com aria-autocomplete,
 *   aria-expanded, aria-controls e aria-activedescendant.
 * - Sugestões usam role="listbox" e options com role="option".
 * - Botões de slot usam aria-pressed para expor estado.
 * - Todos os ícones decorativos têm aria-hidden="true".
 * - Formulário marca aria-busy durante a submissão.
 */

import React, { useState, useEffect, useRef, useId } from 'react';
import { Appointment, AppointmentStatus, UserRegistration, RFCCUser } from '../../types';
import { apiService, BackendAvailableSlot } from '../../services/api';
import {
  Calendar,
  CheckCircle2,
  Info,
  UserCheck,
  Sparkles,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  User,
  Search,
  Loader2,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { PageHeader } from '../ui/PageHeader';
import { Alert, EmptyState, LoadingState } from '../ui/FeedbackStates';
import { maskPhone } from '../../utils/masks';
import { usePatientSearch } from '../../hooks/usePatientSearch';
import { useSpecialties } from '../../context/SpecialtiesContext';

interface AppointmentProps {
  onAddAppointment?: (apt: Appointment) => void;
  currentUser?: RFCCUser;
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  addCompletedCount: () => void;
  appointmentsLoading?: boolean;
  appointmentsError?: string | null;
  onRetryAppointments?: () => void;
  demoMode?: boolean;
}

interface ProfessionalTemplate {
  professional: string;
  role: string;
  dayOfWeekIndex: number;
  time: string;
  room: string;
  especialidadeId: number;
  especialidadeChave: string;
}

interface GeneratedSlot extends ProfessionalTemplate {
  id: string;
  dateString: string;
  formattedDate: string;
  dayOfWeekName: string;
  vagasDisponiveis?: number;
  regraId?: number;
  profissionalId?: number;
}

/** @deprecated Modo demonstração; será removido quando o backend estiver maduro. */
const weeklyTemplate: ProfessionalTemplate[] = [
  { professional: 'Enf. Marina (Saúde da Mulher)', role: 'Enfermeira Coletora', dayOfWeekIndex: 1, time: '08:30', room: 'Consultório 1', especialidadeId: 1, especialidadeChave: 'preventivo' },
  { professional: 'Enf. Marina (Saúde da Mulher)', role: 'Enfermeira Coletora', dayOfWeekIndex: 1, time: '10:00', room: 'Consultório 1', especialidadeId: 1, especialidadeChave: 'preventivo' },
  { professional: 'Dra. Thaysa Rodrigues (Ginecologista)', role: 'Médica Especialista', dayOfWeekIndex: 2, time: '13:30', room: 'Gabinete Médico', especialidadeId: 3, especialidadeChave: 'gineco' },
  { professional: 'Dra. Thaysa Rodrigues (Ginecologista)', role: 'Médica Especialista', dayOfWeekIndex: 2, time: '15:15', room: 'Gabinete Médico', especialidadeId: 3, especialidadeChave: 'gineco' },
  { professional: 'Dra. Helena (Voluntária)', role: 'Psicóloga Clínica', dayOfWeekIndex: 3, time: '09:00', room: 'Sala Apoio', especialidadeId: 2, especialidadeChave: 'psicologia' },
  { professional: 'Dra. Patrícia (Voluntária)', role: 'Fisioterapeuta Pélvica', dayOfWeekIndex: 4, time: '10:30', room: 'Sala Reabilitação', especialidadeId: 2, especialidadeChave: 'fisioterapia' },
  { professional: 'Enf. Marina (Saúde da Mulher)', role: 'Enfermeira Coletora', dayOfWeekIndex: 5, time: '11:00', room: 'Consultório 1', especialidadeId: 1, especialidadeChave: 'preventivo' },
];

const mapBackendSlotToGeneratedSlot = (slot: BackendAvailableSlot): GeneratedSlot => {
  const slotDate = new Date(`${slot.data}T12:00:00`);
  const dayNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  const day = String(slotDate.getDate()).padStart(2, '0');
  const month = String(slotDate.getMonth() + 1).padStart(2, '0');

  return {
    id: slot.id,
    dateString: slot.data,
    formattedDate: `${day}/${month}`,
    dayOfWeekName: dayNames[slotDate.getDay()],
    professional: slot.profissional.nome,
    role: 'Profissional de saúde',
    dayOfWeekIndex: slotDate.getDay() === 0 ? 7 : slotDate.getDay(),
    time: slot.horario,
    room: slot.local_atendimento || 'Local não informado',
    especialidadeId: slot.especialidade.id,
    especialidadeChave: slot.especialidade.nome,
    vagasDisponiveis: slot.vagas_disponiveis,
    regraId: slot.regra_id,
    profissionalId: slot.profissional.id,
  };
};

export const AppointmentSystem: React.FC<AppointmentProps> = ({
  onAddAppointment,
  currentUser,
  appointments,
  setAppointments,
  addCompletedCount,
  appointmentsLoading = false,
  appointmentsError = null,
  onRetryAppointments,
  demoMode = false,
}) => {
  const isPatient = currentUser?.role === 'patient';
  const isAtendente = currentUser?.role === 'receptionist';

  const {
    specialties: especialidades,
    isLoading: loadingEspecialidades,
    error: errorEspecialidades,
  } = useSpecialties();
  const [selectedEspecialidadeId, setSelectedEspecialidadeId] = useState<number>(1);

  const [name, setName] = useState('');
  const [cpf, setCpf] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  const {
    query,
    setQuery,
    results: patientSuggestions,
    isSearching: isSearchingPatients,
    searchError: patientSearchError,
    reloadPatients,
    showResults: showSuggestions,
    setShowResults: setShowSuggestions,
    clearSearch,
    selectPatient,
    selectedPatient,
    inputRef: nameInputRef,
    searchRef: suggestionRef,
  } = usePatientSearch({
    debounceMs: 300,
    minQueryLength: 3,
    maxResults: 10,
  });

  useEffect(() => {
    setName(query);
  }, [query]);

  useEffect(() => {
    if (selectedPatient) {
      setName(selectedPatient.name);
      setCpf(selectedPatient.cpf);
      setPhone(selectedPatient.phone || '');
      setSelectedPatientId(selectedPatient.id);
    }
  }, [selectedPatient]);

  const [currentWeekMonday, setCurrentWeekMonday] = useState<Date>(() => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(today.setDate(diff));
  });

  const [selectedSlot, setSelectedSlot] = useState<GeneratedSlot | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<GeneratedSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [errorSlots, setErrorSlots] = useState<string | null>(null);

  const cpfInputRef = useRef<HTMLInputElement>(null);

  // IDs estáveis para associação rótulo/campo e para o padrão combobox.
  const uid = useId();
  const nameInputId = `appt-name-${uid}`;
  const cpfInputId = `appt-cpf-${uid}`;
  const phoneInputId = `appt-phone-${uid}`;
  const notesInputId = `appt-notes-${uid}`;
  const specialtySelectId = `appt-specialty-${uid}`;
  const suggestionsListId = `appt-suggestions-${uid}`;

  useEffect(() => {
    if (especialidades.length > 0 && !especialidades.some((item) => item.id === selectedEspecialidadeId)) {
      setSelectedEspecialidadeId(especialidades[0].id);
    }
  }, [especialidades, selectedEspecialidadeId]);

  useEffect(() => {
    let active = true;

    const carregarSlots = async () => {
      if (loadingEspecialidades || !selectedEspecialidadeId) return;
      setLoadingSlots(true);
      setErrorSlots(null);
      setSelectedSlot(null);

      try {
        if (demoMode) {
          if (active) {
            setAvailableSlots(
              generateSlotsForCurrentWeek().filter(
                (slot) => slot.especialidadeId === selectedEspecialidadeId,
              ),
            );
          }
          return;
        }

        const inicio = new Date(currentWeekMonday);
        const fim = new Date(currentWeekMonday);
        fim.setDate(fim.getDate() + 6);
        const toIsoDate = (value: Date) => {
          const year = value.getFullYear();
          const month = String(value.getMonth() + 1).padStart(2, '0');
          const day = String(value.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };

        const data = await apiService.fetchAvailableSlots({
          especialidade_id: selectedEspecialidadeId,
          inicio: toIsoDate(inicio),
          fim: toIsoDate(fim),
        });

        if (active) {
          setAvailableSlots(data.filter((slot) => !slot.ocupado).map(mapBackendSlotToGeneratedSlot));
        }
      } catch (error) {
        if (active) {
          setAvailableSlots([]);
          setErrorSlots(
            error instanceof Error ? error.message : 'Não foi possível carregar os horários disponíveis.',
          );
        }
      } finally {
        if (active) setLoadingSlots(false);
      }
    };

    void carregarSlots();
    return () => {
      active = false;
    };
  }, [currentWeekMonday, demoMode, loadingEspecialidades, selectedEspecialidadeId]);

  useEffect(() => {
    if (currentUser && currentUser.role === 'patient') {
      setName(currentUser.name || '');
      setPhone(currentUser.phone || '');
      if (currentUser.cpf) setCpf(currentUser.cpf);
    }
  }, [currentUser]);

  const handleNavigateWeek = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentWeekMonday);
    newDate.setDate(newDate.getDate() + (direction === 'prev' ? -7 : 7));
    setCurrentWeekMonday(newDate);
    setSelectedSlot(null);
  };

  /** @deprecated Suporte ao modo demonstração. */
  const generateSlotsForCurrentWeek = (): GeneratedSlot[] => {
    const daysNames = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const slots: GeneratedSlot[] = [];

    weeklyTemplate.forEach((template) => {
      const slotDate = new Date(currentWeekMonday);
      slotDate.setDate(currentWeekMonday.getDate() + (template.dayOfWeekIndex - 1));

      const year = slotDate.getFullYear();
      const month = String(slotDate.getMonth() + 1).padStart(2, '0');
      const day = String(slotDate.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;

      slots.push({
        ...template,
        id: `${dateString}-${template.time}-${template.room}-${template.especialidadeId}`,
        dateString,
        formattedDate: `${day}/${month}`,
        dayOfWeekName: daysNames[template.dayOfWeekIndex],
      });
    });

    return slots.sort(
      (a, b) => a.dateString.localeCompare(b.dateString) || a.time.localeCompare(b.time),
    );
  };

  const especialidadeSelecionada = especialidades.find((esp) => esp.id === selectedEspecialidadeId);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(maskPhone(e.target.value));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = 'Nome completo é obrigatório.';
    if (cpf.length < 14) newErrors.cpf = 'CPF inválido.';
    if (phone.length < 14) newErrors.phone = 'Telefone inválido.';
    if (!selectedSlot) newErrors.slot = 'Selecione um horário disponível.';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validateForm() || !selectedSlot) return;

    try {
      setIsSubmitting(true);
      setErrors({});

      const pacienteIdExistente =
        currentUser?.role === 'patient'
          ? Number(currentUser.id)
          : selectedPatientId
          ? Number(selectedPatientId)
          : undefined;

      const response = await apiService.createAgendamento({
        paciente_id: pacienteIdExistente,
        nome: name.trim(),
        cpf,
        telefone: phone,
        especialidade_id: selectedEspecialidadeId,
        profissional_id: selectedSlot.profissionalId,
        data: selectedSlot.dateString,
        horario: selectedSlot.time,
      });

      if (!response.success) {
        setErrors({ api: response.error || 'Falha ao gravar o agendamento no servidor.' });
        return;
      }

      const protocolId = `RFCC-${Math.floor(100000 + Math.random() * 900000)}`;

      const newAppointment: Appointment = {
        id: protocolId,
        name: name.trim(),
        cpf,
        phone,
        birthDate: '',
        examType: String(selectedEspecialidadeId) as unknown as Appointment['examType'],
        priority: 'routine',
        preferredDate: selectedSlot.dateString,
        preferredPeriod: 'morning',
        status: 'confirmed',
        scheduledDate: `${selectedSlot.dayOfWeekName} (${selectedSlot.formattedDate})`,
        scheduledTime: selectedSlot.time,
        profissionalId: selectedSlot.profissionalId,
        profissionalNome: selectedSlot.professional,
        notes: isAtendente
          ? `Profissional: ${selectedSlot.professional} [Agendado por recepção]`
          : notes.trim()
          ? `${notes} | Profissional: ${selectedSlot.professional}`
          : `Profissional: ${selectedSlot.professional}`,
        createdAt: new Date().toISOString(),
      };

      if (onAddAppointment) {
        onAddAppointment(newAppointment);
      }

      addCompletedCount();

      setSuccessMsg(
        `Agendamento realizado com sucesso. Código: ${protocolId}. ` +
          `${selectedSlot.dayOfWeekName}, ${selectedSlot.formattedDate} às ${selectedSlot.time}. ` +
          `Profissional: ${selectedSlot.professional}.`,
      );

      setName('');
      setCpf('');
      setPhone('');
      setNotes('');
      setSelectedPatientId(null);
      setSelectedSlot(null);
      setErrors({});
      clearSearch();

      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro inesperado. Tente novamente.';
      setErrors({ api: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCadernoPeriodLabel = () => {
    const endOfWeek = new Date(currentWeekMonday);
    endOfWeek.setDate(currentWeekMonday.getDate() + 4);
    const options: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
    return `${currentWeekMonday.getDate()} a ${endOfWeek.getDate()} de ${currentWeekMonday.toLocaleDateString('pt-BR', options)}`;
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 bg-brand-bg-page h-full flex flex-col">
      <PageHeader
        title="Agendar atendimento"
        description="Preencha os dados da paciente e escolha um horário disponível."
        actions={<Calendar className="w-8 h-8 text-brand-text-accent" aria-hidden="true" />}
      />

      {successMsg && (
        <div className="mb-6">
          <Alert variant="success" title="Agendamento realizado">{successMsg}</Alert>
        </div>
      )}

      {errors.api && (
        <div className="mb-6">
          <Alert variant="error" title="Não foi possível concluir">{errors.api}</Alert>
        </div>
      )}

      {appointmentsError && (
        <div className="mb-6">
          <Alert
            variant="error"
            title="Agendamentos indisponíveis"
            onRetry={onRetryAppointments}
          >
            {appointmentsError}. Os dados exibidos não foram atualizados.
          </Alert>
        </div>
      )}

      {appointmentsLoading && (
        <div className="mb-6">
          <LoadingState label="Atualizando agendamentos..." compact />
        </div>
      )}

      {patientSearchError && (
        <div className="mb-6">
          <Alert
            variant="error"
            title="Busca de pacientes indisponível"
            onRetry={reloadPatients}
          >
            {patientSearchError}
          </Alert>
        </div>
      )}

      <div
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1 pb-4"
        aria-busy={isSubmitting}
      >
        {/* COLUNA 1: FORMULÁRIO */}
        <div className="lg:col-span-7 bg-brand-bg-card rounded-2xl shadow-sm border border-brand-border p-6 sm:p-8 text-left flex flex-col h-full">
          <h2 className="text-lg font-bold text-brand-primary flex items-center gap-2 pb-4 border-b border-brand-border mb-6 shrink-0">
            <UserCheck className="w-5 h-5 text-brand-text-accent" aria-hidden="true" />
            <span>Dados da paciente</span>
            {selectedPatientId && (
              <span className="ml-2 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Paciente existente
              </span>
            )}
            {selectedPatientId && (
              <button
                type="button"
                onClick={() => {
                  clearSearch();
                  setName('');
                  setCpf('');
                  setPhone('');
                  setSelectedPatientId(null);
                }}
                className="ml-auto text-xs text-brand-text-secondary hover:text-rose-600 transition-colors"
                title="Limpar seleção"
                aria-label="Limpar paciente selecionada"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5 flex-1 flex flex-col" aria-busy={isSubmitting} noValidate>
            {/* Nome com autocomplete (combobox) */}
            <div className="relative" ref={suggestionRef}>
              <label htmlFor={nameInputId} className="block text-sm font-semibold text-brand-text-primary mb-1.5">
                Nome completo *
              </label>
              <div className="relative">
                <input
                  id={nameInputId}
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setQuery(e.target.value);
                    setSelectedPatientId(null);
                  }}
                  onFocus={() => {
                    if (name.length >= 3 && patientSuggestions.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                  disabled={isPatient || isSubmitting}
                  className={`w-full px-4 py-2.5 rounded-xl border ${
                    errors.name ? 'border-rose-400 bg-rose-50/10' : 'border-brand-border'
                  } bg-brand-bg-card text-sm text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong pr-10 transition`}
                  placeholder="Ex: Maria da Silva"
                  required
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestions && patientSuggestions.length > 0}
                  aria-controls={suggestionsListId}
                  aria-invalid={Boolean(errors.name)}
                />
                {isSearchingPatients && (
                  <Loader2
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary animate-spin"
                    aria-hidden="true"
                  />
                )}
                {!isSearchingPatients && name.length >= 3 && !showSuggestions && (
                  <Search
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary"
                    aria-hidden="true"
                  />
                )}
              </div>

              {showSuggestions && patientSuggestions.length > 0 && (
                <ul
                  id={suggestionsListId}
                  role="listbox"
                  aria-label="Sugestões de pacientes"
                  className="absolute z-50 w-full mt-1 bg-brand-bg-card rounded-xl border border-brand-border shadow-lg max-h-60 overflow-y-auto"
                >
                  {patientSuggestions.map((patient) => (
                    <li key={patient.id} role="option" aria-selected={false}>
                      <button
                        type="button"
                        onClick={() => {
                          selectPatient(patient);
                          setSelectedPatientId(patient.id);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-brand-primary-light transition-colors border-b border-brand-border last:border-0 flex items-center gap-3"
                      >
                        <div
                          className="w-8 h-8 rounded-full bg-brand-accent/10 flex items-center justify-center text-brand-text-accent font-bold text-xs"
                          aria-hidden="true"
                        >
                          {patient.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-brand-text-primary truncate">
                            {patient.name}
                          </p>
                          <p className="text-xs text-brand-text-secondary font-mono">
                            CPF: {patient.cpf} • {patient.phone || 'Sem telefone'}
                          </p>
                        </div>
                        {patient.isPartial && (
                          <span className="text-[10px] font-medium bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full whitespace-nowrap">
                            Pré-cadastro
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {errors.name && (
                <p className="text-xs text-rose-600 mt-1.5" role="alert">
                  {errors.name}
                </p>
              )}
              {name.length >= 3 &&
                !showSuggestions &&
                !isSearchingPatients &&
                patientSuggestions.length === 0 && (
                  <p className="text-xs text-brand-text-secondary mt-1">
                    Nenhum paciente encontrado. Continue digitando ou preencha os dados para um novo cadastro.
                  </p>
                )}
            </div>

            {/* CPF */}
            <div className="relative">
              <label htmlFor={cpfInputId} className="block text-sm font-semibold text-brand-text-primary mb-1.5">
                CPF *
              </label>
              <div className="relative">
                <input
                  id={cpfInputId}
                  ref={cpfInputRef}
                  type="text"
                  value={cpf}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, '');
                    let formatted = value;
                    if (value.length > 3 && value.length <= 6) formatted = `${value.slice(0, 3)}.${value.slice(3)}`;
                    else if (value.length > 6 && value.length <= 9) formatted = `${value.slice(0, 3)}.${value.slice(3, 6)}.${value.slice(6)}`;
                    else if (value.length > 9) formatted = `${value.slice(0, 3)}.${value.slice(3, 6)}.${value.slice(6, 9)}-${value.slice(9, 11)}`;
                    setCpf(formatted.slice(0, 14));
                    setSelectedPatientId(null);
                  }}
                  onFocus={() => {
                    if (cpf.replace(/\D/g, '').length >= 4) {
                      setQuery(cpf);
                    }
                  }}
                  disabled={isPatient || isSubmitting}
                  className={`w-full px-4 py-2.5 rounded-xl border ${
                    errors.cpf ? 'border-rose-400 bg-rose-50/10' : 'border-brand-border'
                  } bg-brand-bg-card text-sm font-mono text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong pr-10 transition`}
                  placeholder="000.000.000-00"
                  required
                  autoComplete="off"
                  aria-invalid={Boolean(errors.cpf)}
                />
                {isSearchingPatients && (
                  <Loader2
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary animate-spin"
                    aria-hidden="true"
                  />
                )}
              </div>
              {errors.cpf && (
                <p className="text-xs text-rose-600 mt-1.5" role="alert">
                  {errors.cpf}
                </p>
              )}
            </div>

            {/* Telefone */}
            <div>
              <label htmlFor={phoneInputId} className="block text-sm font-semibold text-brand-text-primary mb-1.5">
                Telefone / WhatsApp *
              </label>
              <input
                id={phoneInputId}
                type="text"
                value={phone}
                onChange={handlePhoneChange}
                disabled={isPatient || isSubmitting}
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.phone ? 'border-rose-400 bg-rose-50/10' : 'border-brand-border'
                } bg-brand-bg-card text-sm font-mono text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong transition`}
                placeholder="(00) 00000-0000"
                required
                aria-invalid={Boolean(errors.phone)}
              />
              {errors.phone && (
                <p className="text-xs text-rose-600 mt-1.5" role="alert">
                  {errors.phone}
                </p>
              )}
            </div>

            {/* Especialidade */}
            <div>
              <label htmlFor={specialtySelectId} className="block text-sm font-semibold text-brand-text-primary mb-1.5">
                Especialidade *
              </label>

              {loadingEspecialidades ? (
                <LoadingState label="Carregando especialidades..." compact />
              ) : errorEspecialidades ? (
                <Alert variant="error" title="Catálogo indisponível">{errorEspecialidades}</Alert>
              ) : especialidades.length === 0 ? (
                <EmptyState
                  title="Nenhuma especialidade disponível"
                  description="Cadastre uma especialidade para iniciar os agendamentos."
                  icon={<Info className="w-5 h-5" />}
                />
              ) : (
                <select
                  id={specialtySelectId}
                  value={selectedEspecialidadeId}
                  onChange={(e) => {
                    setSelectedEspecialidadeId(Number(e.target.value));
                    setSelectedSlot(null);
                    setErrors((current) => ({ ...current, slot: '' }));
                  }}
                  disabled={isSubmitting}
                  className="w-full px-4 py-2.5 rounded-xl border border-brand-border bg-brand-bg-card text-sm text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong transition"
                >
                  {especialidades.map((esp) => (
                    <option key={esp.id} value={esp.id}>
                      {esp.nome}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Observações */}
            <div className="flex-1 flex flex-col min-h-[120px]">
              <label htmlFor={notesInputId} className="block text-sm font-semibold text-brand-text-primary mb-1.5">
                Observações (opcional)
              </label>
              {isAtendente ? (
                <div className="w-full px-4 py-3 rounded-xl border border-amber-200 bg-amber-50/60 text-xs text-amber-800 flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">
                    Informações clínicas são restritas à equipe de saúde, conforme LGPD.
                  </span>
                </div>
              ) : (
                <textarea
                  id={notesInputId}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full flex-1 px-4 py-3 rounded-xl border border-brand-border bg-brand-bg-card text-sm text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong resize-none transition"
                  placeholder="Ex: Histórico familiar, alergias, preferência de horário..."
                />
              )}
            </div>

            {errors.slot && (
              <p
                className="p-3 bg-rose-50 text-rose-700 rounded-lg text-sm font-medium border border-rose-200 mt-2"
                role="alert"
              >
                {errors.slot}
              </p>
            )}

            <div className="pt-4 shrink-0 mt-auto">
              <button
                type="submit"
                disabled={isSubmitting || loadingEspecialidades || especialidades.length === 0}
                aria-busy={isSubmitting}
                className={`w-full py-3.5 font-bold rounded-xl text-sm uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-2 shadow-md ${
                  isSubmitting || loadingEspecialidades || especialidades.length === 0
                    ? 'bg-slate-400 text-white cursor-not-allowed'
                    : 'bg-brand-primary hover:bg-brand-primary-hover text-white hover:-translate-y-0.5'
                }`}
              >
                <Sparkles
                  className={`w-5 h-5 text-brand-accent ${isSubmitting ? '' : 'animate-pulse'}`}
                  aria-hidden="true"
                />
                <span>
                  {isSubmitting
                    ? 'Agendando...'
                    : loadingEspecialidades
                    ? 'Carregando especialidades...'
                    : 'Agendar atendimento'}
                </span>
              </button>
            </div>
          </form>

          {/* Preparo para o exame */}
          <div className="mt-6 pt-5 border-t border-brand-border text-left shrink-0">
            <h3 className="text-sm font-bold text-brand-text-primary mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
              <span>Preparo para o exame</span>
            </h3>

            {especialidadeSelecionada?.descricao_preparo ? (
              <div className="bg-brand-primary-light p-4 rounded-xl border border-brand-border text-sm text-brand-text-secondary leading-relaxed">
                {especialidadeSelecionada.descricao_preparo}
              </div>
            ) : (
              <p className="text-sm text-brand-text-secondary italic opacity-80">
                Nenhuma orientação específica para este exame.
              </p>
            )}
          </div>
        </div>

        {/* COLUNA 2: AGENDA SEMANAL */}
        <div className="lg:col-span-5 bg-brand-bg-card rounded-2xl border border-brand-accent-border p-6 shadow-sm text-left relative overflow-hidden flex flex-col h-full">
          <div className="bg-brand-primary-light border border-brand-border rounded-xl p-4 mb-6 flex items-center justify-between shadow-inner shrink-0">
            <button
              type="button"
              onClick={() => handleNavigateWeek('prev')}
              disabled={isSubmitting}
              aria-label="Semana anterior"
              className="p-2.5 rounded-lg bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent shadow-sm transition-transform hover:-translate-x-1 cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-6 h-6" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-center">
              <span className="text-xs uppercase font-mono tracking-widest text-brand-text-secondary font-bold mb-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-text-accent" aria-hidden="true" /> Agenda
              </span>
              <h3 className="font-black text-lg text-brand-primary capitalize text-center leading-tight">
                {getCadernoPeriodLabel()}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => handleNavigateWeek('next')}
              disabled={isSubmitting}
              aria-label="Próxima semana"
              className="p-2.5 rounded-lg bg-brand-accent-strong hover:bg-brand-accent-strong-hover text-brand-on-accent shadow-sm transition-transform hover:translate-x-1 cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>

          <div
            className="space-y-3 flex-1 overflow-y-auto pr-2 max-h-[400px] lg:max-h-[calc(100vh-320px)] custom-scrollbar"
            aria-live="polite"
            aria-busy={loadingEspecialidades || loadingSlots}
          >
            {loadingEspecialidades || loadingSlots ? (
              <LoadingState label="Carregando horários..." />
            ) : errorSlots ? (
              <Alert variant="error" title="Horários indisponíveis">{errorSlots}</Alert>
            ) : especialidades.length === 0 ? (
              <EmptyState
                title="Agenda indisponível"
                description="Cadastre uma especialidade para visualizar os horários disponíveis."
                icon={<Calendar className="w-8 h-8" />}
              />
            ) : availableSlots.length > 0 ? (
              availableSlots.map((slot) => {
                const isSelected = selectedSlot?.id === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    disabled={isSubmitting}
                    aria-pressed={isSelected}
                    aria-label={`Horário ${slot.time} em ${slot.dayOfWeekName} ${slot.formattedDate} com ${slot.professional}`}
                    className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-brand-accent-light border-brand-accent-strong shadow-md ring-1 ring-brand-accent-strong scale-[1.02]'
                        : 'bg-brand-bg-card border-brand-border hover:bg-brand-primary-light hover:border-brand-accent-border hover:shadow-sm'
                    }`}
                  >
                    <div className="space-y-1 max-w-[75%]">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-xs font-black text-brand-primary bg-brand-primary-light px-2 py-1 rounded font-mono">
                          {slot.time}
                        </span>
                        <span className="text-sm font-extrabold text-brand-text-primary">
                          {slot.dayOfWeekName}
                        </span>
                        <span className="text-xs font-bold text-brand-text-accent bg-brand-accent-light px-1.5 py-0.5 rounded border border-brand-accent-border font-mono">
                          {slot.formattedDate}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-brand-text-secondary" aria-hidden="true" />
                        <p className="font-semibold text-brand-text-primary text-sm pt-1 truncate">
                          {slot.professional}
                        </p>
                      </div>
                      <span className="text-xs text-brand-text-secondary block uppercase font-mono tracking-wider">
                        {slot.room} • {slot.role}
                        {slot.vagasDisponiveis !== undefined ? ` • ${slot.vagasDisponiveis} vaga(s)` : ''}
                      </span>
                    </div>

                    <div className="shrink-0 pl-2">
                      {isSelected ? (
                        <span className="w-6 h-6 bg-emerald-500 text-white rounded-full flex items-center justify-center text-sm shadow-md">
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="text-xs text-brand-text-secondary font-bold px-3 py-1.5 bg-brand-bg-card rounded-lg border border-brand-border block uppercase font-mono transition-colors shadow-sm">
                          Reservar
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            ) : (
              <EmptyState
                title="Nenhum horário disponível"
                description="Navegue pelas semanas ou selecione outra especialidade."
                icon={<Info className="w-8 h-8" />}
              />
            )}
          </div>

          {selectedSlot && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="mt-5 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-950 flex flex-col gap-2 shrink-0 shadow-sm"
              role="status"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-extrabold text-brand-text-primary text-sm">
                    Horário selecionado
                  </p>
                  <p className="text-sm text-emerald-800 font-medium mt-1">
                    {selectedSlot.dayOfWeekName}, {selectedSlot.formattedDate} às{' '}
                    <strong className="font-mono text-brand-text-accent">{selectedSlot.time}</strong>
                  </p>
                  <p className="text-xs text-brand-text-secondary mt-1 flex items-center gap-1">
                    <User className="w-3 h-3" aria-hidden="true" /> Profissional:{' '}
                    {selectedSlot.professional}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </main>
  );
};

export default AppointmentSystem;