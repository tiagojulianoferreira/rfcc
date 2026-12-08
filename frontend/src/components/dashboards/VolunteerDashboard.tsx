// src/components/dashboards/VolunteerDashboard.tsx

/**
 * @file VolunteerDashboard.tsx
 * @description Painel da Fila de Atendimento e Triagem da RFCC Tubarão.
 *
 * Acessibilidade:
 * - Botões de ação carregam o nome da paciente no aria-label, evitando
 *   ambiguidade para leitores de tela quando a mesma ação aparece várias vezes.
 * - Ícones decorativos recebem aria-hidden="true".
 * - Estatísticas são uma região com cabeçalho próprio.
 * - Lista de agendamentos é uma lista semântica (ul/li).
 * - Região de privacidade usa aria-pressed no toggle.
 * - Campo de busca e data têm rótulos acessíveis.
 */

import React, { useState, useEffect, useCallback, useId } from 'react';
import {
  Appointment,
  UserRegistration,
  RFCCUser,
  AppointmentStatus,
} from '../../types';
import {
  mapFrontendStatusToBackend,
  isValidAppointmentStatus,
  ALL_APPOINTMENT_STATUSES,
} from '../../constants/appointmentStatus';
import {
  Users,
  ShieldCheck,
  Search,
  ChevronLeft,
  ChevronRight,
  FileText,
  AlertTriangle,
  RefreshCw,
  Clock,
  CheckCircle2,
  Database,
  Play,
  Check,
  XCircle,
  Ban,
  X,
  UserCheck,
  Loader2,
  ChevronUp,
  Calendar,
  User,
  Edit3,
} from 'lucide-react';
import { cleanId, mapAppointmentToPatient } from '../../utils/mappers';
import { apiService, BackendAgendamento } from '../../services/api';
import { RescheduleModal } from '../features/RescheduleModal';
import { maskCpf, maskPhone } from '../../utils/masks';
import type { DossierTab } from '../modals/DossiePacienteModal/types';

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  in_progress: 'Em Atendimento',
  completed: 'Realizado',
  missed: 'Faltou',
  cancelled: 'Cancelado',
};

const STATUS_COLORS: Record<AppointmentStatus, string> = {
  pending: 'bg-slate-100 text-slate-700 border-slate-200',
  confirmed: 'bg-blue-100 text-blue-700 border-blue-200',
  in_progress: 'bg-amber-100 text-amber-800 border-amber-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  missed: 'bg-rose-100 text-rose-800 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_ICONS: Record<AppointmentStatus, React.ReactNode> = {
  pending: <Clock className="w-3.5 h-3.5" aria-hidden="true" />,
  confirmed: <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />,
  in_progress: <Play className="w-3.5 h-3.5" aria-hidden="true" />,
  completed: <Check className="w-3.5 h-3.5" aria-hidden="true" />,
  missed: <XCircle className="w-3.5 h-3.5" aria-hidden="true" />,
  cancelled: <Ban className="w-3.5 h-3.5" aria-hidden="true" />,
};

const ALL_STATUSES: AppointmentStatus[] = ALL_APPOINTMENT_STATUSES;

interface VolunteerDashboardProps {
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  currentUser: RFCCUser;
  onLogout: () => void;
  onOpenDossie: (
    paciente: UserRegistration,
    tab?: DossierTab,
    agendamentoId?: number | null,
  ) => void;
  onRefreshAppointments?: () => void;
}

export const VolunteerDashboard: React.FC<VolunteerDashboardProps> = ({
  appointments,
  setAppointments,
  currentUser,
  onOpenDossie,
  onRefreshAppointments,
}) => {
  const [queueSearchQuery, setQueueSearchQuery] = useState('');
  const [isDataMasked, setIsDataMasked] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(
    () => new Date().toISOString().split('T')[0],
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | number | null>(null);
  const [collapsedItems, setCollapsedItems] = useState<Set<string | number>>(new Set());
  const [rescheduleAppointment, setRescheduleAppointment] = useState<Appointment | null>(null);
  const [editingStatus, setEditingStatus] = useState<string | number | null>(null);

  const userRole = currentUser.role ?? 'receptionist';
  const isCoordinator = userRole === 'coordinator';
  const isNurse = userRole === 'nurse';
  const isReceptionist = userRole === 'receptionist';
  const canCancel = isCoordinator || isNurse;
  const canPerformActions = isCoordinator || isNurse || isReceptionist;

  const uid = useId();
  const searchInputId = `queue-search-${uid}`;
  const dateInputId = `queue-date-${uid}`;

  const mapBackendAgendamentoToAppointment = (
    backendApt: BackendAgendamento,
  ): Appointment => {
    const statusMap: Record<string, AppointmentStatus> = {
      confirmado: 'confirmed',
      pendente: 'pending',
      em_atendimento: 'in_progress',
      realizado: 'completed',
      faltou: 'missed',
      cancelado: 'cancelled',
    };

    const frontendStatus = statusMap[backendApt.status] || 'pending';

    return {
      id: String(backendApt.id),
      name: backendApt.paciente?.nome || 'Paciente não identificado',
      cpf: backendApt.paciente?.cpf || '',
      phone: backendApt.paciente?.telefone || '',
      scheduledDate: backendApt.data,
      preferredDate: backendApt.data,
      scheduledTime: backendApt.horario,
      status: frontendStatus,
      specialty: backendApt.especialidade?.nome || 'Atendimento Geral',
      isPartial: backendApt.paciente?.cadastro_parcial ?? false,
      profissionalId: backendApt.profissional_id,
    };
  };

  const fetchFilaDoBackend = useCallback(
    async (dataISO: string) => {
      setIsRefreshing(true);
      try {
        const backendData = await apiService.getAgendamentosPorData(dataISO);
        if (backendData && Array.isArray(backendData)) {
          const MappedAppointments = backendData.map(mapBackendAgendamentoToAppointment);
          setAppointments((prev) => {
            const deOutrasDatas = prev.filter(
              (a) => a.scheduledDate !== dataISO && a.preferredDate !== dataISO,
            );
            return [...MappedAppointments, ...deOutrasDatas];
          });
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn('[FilaDiaria] Erro ao carregar agendamentos:', err);
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [setAppointments],
  );

  useEffect(() => {
    void fetchFilaDoBackend(selectedDate);
  }, [selectedDate, fetchFilaDoBackend]);

  const handleShiftDate = (days: number) => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    const dateObj = new Date(year, month - 1, day);
    dateObj.setDate(dateObj.getDate() + days);
    setSelectedDate(dateObj.toISOString().split('T')[0]);
  };

  const handleManualRefresh = async () => {
    if (onRefreshAppointments) await onRefreshAppointments();
    await fetchFilaDoBackend(selectedDate);
  };

  const updateAppointmentStatus = async (
    appointment: Appointment,
    newStatus: AppointmentStatus,
  ) => {
    const appointmentId =
      typeof appointment.id === 'string' ? parseInt(appointment.id) : appointment.id;
    if (isNaN(appointmentId)) return;

    if (!isValidAppointmentStatus(newStatus)) {
      if (import.meta.env.DEV) {
        console.warn(`[VolunteerDashboard] Status inválido: ${newStatus}`);
      }
      return;
    }

    if (newStatus === 'cancelled' || newStatus === 'missed') {
      const actionLabel = newStatus === 'cancelled' ? 'cancelar' : 'marcar como faltou';
      if (!window.confirm(`Deseja ${actionLabel} o agendamento de ${appointment.name}?`)) {
        return;
      }
    }

    setActionLoading(appointment.id);
    try {
      const backendStatus = mapFrontendStatusToBackend(newStatus);
      const result = await apiService.updateAgendamentoStatus(
        appointmentId,
        backendStatus as 'confirmado' | 'em_atendimento' | 'realizado' | 'faltou' | 'cancelado',
      );
      if (result.success) {
        await fetchFilaDoBackend(selectedDate);
        setEditingStatus(null);
      } else {
        alert(`Erro ao atualizar status: ${result.error || 'Tente novamente.'}`);
      }
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Erro ao atualizar status:', err);
      }
      alert('Erro ao atualizar status do agendamento.');
    } finally {
      setActionLoading(null);
    }
  };

  const cancelAppointment = async (appointment: Appointment) => {
    if (!window.confirm(`Deseja cancelar o agendamento de ${appointment.name}?`)) return;
    await updateAppointmentStatus(appointment, 'cancelled');
  };

  const handleOpenDossierForAppointment = (apt: Appointment) => {
    const pacienteMapped = mapAppointmentToPatient(apt);
    const agendamentoIdNumerico = cleanId(apt.id);
    onOpenDossie(pacienteMapped, 'atendimento', agendamentoIdNumerico);
  };

  const openRescheduleModal = (appointment: Appointment) =>
    setRescheduleAppointment(appointment);
  const closeRescheduleModal = () => setRescheduleAppointment(null);
  const handleRescheduleSuccess = () => {
    void fetchFilaDoBackend(selectedDate);
    if (onRefreshAppointments) onRefreshAppointments();
  };

  const toggleCollapse = (id: string | number) => {
    setCollapsedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
    if (!collapsedItems.has(id)) {
      setEditingStatus(null);
    }
  };

  const isCollapsed = (id: string | number) => collapsedItems.has(id);

  const toggleEditStatus = (id: string | number) => {
    setEditingStatus((prev) => (prev === id ? null : id));
  };

  const renderStatusBadge = (status: AppointmentStatus) => {
    const label = STATUS_LABELS[status] || status;
    const colorClass = STATUS_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-200';
    const icon = STATUS_ICONS[status] || null;
    const isInProgress = status === 'in_progress';

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${colorClass} ${
          isInProgress ? 'animate-pulse' : ''
        }`}
        aria-label={`Status: ${label}`}
      >
        {icon}
        {label}
      </span>
    );
  };

  const filteredAppointments = appointments.filter((apt) => {
    const aptDate = apt.scheduledDate ? apt.scheduledDate.split('T')[0] : '';
    const dateMatch = aptDate === selectedDate || apt.preferredDate === selectedDate;
    if (!queueSearchQuery.trim()) return dateMatch;
    const query = queueSearchQuery.toLowerCase().trim();
    const cleanQuery = query.replace(/[^\d]/g, '');
    const nameMatch = (apt.name || '').toLowerCase().includes(query);
    const cpfMatch = Boolean(
      cleanQuery && (apt.cpf || '').replace(/[^\d]/g, '').includes(cleanQuery),
    );
    return dateMatch && (nameMatch || cpfMatch);
  });

  const stats = {
    total: filteredAppointments.length,
    pending: filteredAppointments.filter((a) => a.status === 'pending').length,
    confirmados: filteredAppointments.filter((a) => a.status === 'confirmed').length,
    emAtendimento: filteredAppointments.filter((a) => a.status === 'in_progress').length,
    realizados: filteredAppointments.filter((a) => a.status === 'completed').length,
    faltaram: filteredAppointments.filter((a) => a.status === 'missed').length,
  };

  const isToday = selectedDate === new Date().toISOString().split('T')[0];

  const formatDisplayDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 bg-brand-bg-page font-sans">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-text-primary tracking-tight flex items-center gap-2">
            <Users className="w-7 h-7 text-brand-primary" aria-hidden="true" />
            <span>Fila de atendimento</span>
          </h1>
          <p className="text-sm text-brand-text-secondary mt-1">
            {formatDisplayDate(selectedDate)}
            {isToday && (
              <span className="ml-2 text-xs font-medium text-brand-text-accent bg-brand-accent-light px-2 py-0.5 rounded-full border border-brand-accent-border">
                Hoje
              </span>
            )}
          </p>
        </div>

        <button
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          aria-busy={isRefreshing}
          className="text-xs bg-brand-bg-card hover:bg-brand-primary-light text-brand-text-primary font-bold px-3 py-2 rounded-xl border border-brand-border transition flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-brand-text-secondary ${
              isRefreshing ? 'animate-spin text-brand-text-accent' : ''
            }`}
            aria-hidden="true"
          />
          <span>Atualizar</span>
        </button>
      </div>

      <section aria-labelledby="fila-stats-title" className="mb-6">
        <h2 id="fila-stats-title" className="sr-only">
          Estatísticas do dia
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          <div className="bg-brand-bg-card rounded-xl border border-brand-border p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-brand-primary">{stats.total}</p>
            <p className="text-[10px] text-brand-text-secondary">Total</p>
          </div>
          <div className="bg-brand-bg-card rounded-xl border border-brand-border p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-slate-600">{stats.pending}</p>
            <p className="text-[10px] text-brand-text-secondary">Pendentes</p>
          </div>
          <div className="bg-brand-bg-card rounded-xl border border-brand-border p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-blue-600">{stats.confirmados}</p>
            <p className="text-[10px] text-brand-text-secondary">Confirmadas</p>
          </div>
          <div className="bg-brand-bg-card rounded-xl border border-brand-border p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-amber-600">{stats.emAtendimento}</p>
            <p className="text-[10px] text-brand-text-secondary">Em atendimento</p>
          </div>
          <div className="bg-brand-bg-card rounded-xl border border-brand-border p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-emerald-600">{stats.realizados}</p>
            <p className="text-[10px] text-brand-text-secondary">Realizadas</p>
          </div>
          <div className="bg-brand-bg-card rounded-xl border border-brand-border p-3 text-center shadow-sm">
            <p className="text-xl font-bold text-rose-600">{stats.faltaram}</p>
            <p className="text-[10px] text-brand-text-secondary">Faltas</p>
          </div>
        </div>
      </section>

      <section
        aria-label="Filtros e ferramentas da fila"
        className="bg-brand-bg-card rounded-2xl border border-brand-border p-4 mb-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
      >
        <div className="flex items-center gap-2 bg-brand-primary-light p-1.5 rounded-xl border border-brand-border">
          <button
            onClick={() => handleShiftDate(-1)}
            className="p-1.5 rounded-lg hover:bg-brand-bg-card text-brand-text-secondary cursor-pointer transition"
            aria-label="Dia anterior"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <label htmlFor={dateInputId} className="sr-only">
            Data da fila
          </label>
          <input
            id={dateInputId}
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs font-bold text-brand-text-primary bg-transparent border-none outline-none cursor-pointer text-center w-[130px]"
          />
          <button
            onClick={() => handleShiftDate(1)}
            className="p-1.5 rounded-lg hover:bg-brand-bg-card text-brand-text-secondary cursor-pointer transition"
            aria-label="Próximo dia"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor={searchInputId} className="sr-only">
            Buscar paciente na fila
          </label>
          <input
            id={searchInputId}
            type="search"
            value={queueSearchQuery}
            onChange={(e) => setQueueSearchQuery(e.target.value)}
            placeholder="Buscar paciente ou CPF..."
            className="w-full text-xs p-2.5 pl-9 border border-brand-border rounded-xl bg-brand-bg-card text-brand-text-primary outline-none focus:border-brand-accent-strong focus:ring-2 focus:ring-brand-accent-strong/20 transition"
          />
          <Search
            className="absolute left-3 top-3 w-4 h-4 text-brand-text-secondary"
            aria-hidden="true"
          />
        </div>

        <div className="flex items-center gap-2 bg-brand-accent-light p-2 px-3 rounded-xl border border-brand-accent-border">
          <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          <span className="text-[11px] font-bold text-brand-text-primary">Privacidade LGPD</span>
          <button
            onClick={() => setIsDataMasked(!isDataMasked)}
            className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition ${
              isDataMasked ? 'bg-brand-accent-strong' : 'bg-slate-300'
            }`}
            role="switch"
            aria-checked={isDataMasked}
            aria-label={isDataMasked ? 'Dados pessoais mascarados' : 'Dados pessoais visíveis'}
          >
            <span
              className={`bg-white w-4 h-4 rounded-full shadow-sm transform transition ${
                isDataMasked ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {filteredAppointments.length === 0 ? (
        <div className="bg-brand-bg-card p-12 rounded-2xl border border-brand-border text-center space-y-3 shadow-sm">
          <Database
            className="w-9 h-9 text-brand-text-secondary mx-auto"
            aria-hidden="true"
          />
          <h2 className="text-sm font-bold text-brand-text-primary">
            Nenhuma paciente na fila hoje
          </h2>
          <p className="text-brand-text-secondary text-xs">
            Não há agendamentos para o dia{' '}
            <strong className="font-mono text-brand-text-primary">
              {selectedDate.split('-').reverse().join('/')}
            </strong>
            .
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3" aria-label="Agendamentos do dia">
          {filteredAppointments.map((apt) => {
            const status = apt.status;
            const isCompleted = status === 'completed';
            const isCancelled = status === 'cancelled';
            const isAbsent = status === 'missed';
            const isActive =
              status === 'confirmed' || status === 'in_progress' || status === 'pending';
            const collapsed = isCollapsed(apt.id);
            const isEditing = editingStatus === apt.id;

            return (
              <li
                key={apt.id}
                className={`bg-brand-bg-card rounded-2xl border p-4 transition-all shadow-sm ${
                  isCancelled || isAbsent
                    ? 'border-brand-border opacity-70'
                    : isCompleted
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : status === 'in_progress'
                    ? 'border-amber-300 ring-2 ring-amber-200 bg-amber-50/30'
                    : 'border-brand-border hover:border-brand-accent-border'
                }`}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-brand-primary text-sm truncate">
                        {apt.name}
                      </span>
                      {renderStatusBadge(status)}
                      {apt.isPartial && !isCompleted && !isCancelled && (
                        <span className="text-amber-800 bg-amber-50 text-[10px] font-bold px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1 whitespace-nowrap">
                          <AlertTriangle className="w-3 h-3 text-amber-600" aria-hidden="true" />
                          Pré-cadastro
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-brand-text-secondary font-mono flex-wrap">
                      <span>CPF: {isDataMasked ? maskCpf(apt.cpf) : apt.cpf}</span>
                      <span>Fone: {isDataMasked ? maskPhone(apt.phone) : apt.phone}</span>
                      {apt.specialty && (
                        <span className="text-brand-text-secondary font-sans">
                          • {apt.specialty}
                        </span>
                      )}
                      <span className="text-brand-text-secondary font-sans">
                        • {apt.scheduledTime || '--:--'}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 flex-wrap">
                    {canPerformActions && (
                      <button
                        onClick={() => toggleEditStatus(apt.id)}
                        className="p-2 rounded-xl bg-brand-primary-light hover:bg-brand-accent-light text-brand-text-secondary hover:text-brand-text-primary transition-all flex items-center gap-1"
                        title="Editar status"
                        aria-label={`Editar status de ${apt.name}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {isActive && canPerformActions && (
                      <>
                        <button
                          onClick={() => updateAppointmentStatus(apt, 'completed')}
                          disabled={actionLoading === apt.id}
                          className="px-3 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-semibold transition-all hover:shadow-sm disabled:opacity-50 flex items-center gap-1.5 border border-emerald-200"
                          title="Realizar atendimento"
                          aria-label={`Marcar atendimento de ${apt.name} como realizado`}
                          aria-busy={actionLoading === apt.id}
                        >
                          {actionLoading === apt.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Realizar
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => updateAppointmentStatus(apt, 'missed')}
                          disabled={actionLoading === apt.id}
                          className="px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-semibold transition-all hover:shadow-sm disabled:opacity-50 flex items-center gap-1.5 border border-rose-200"
                          title="Registrar falta"
                          aria-label={`Registrar falta de ${apt.name}`}
                          aria-busy={actionLoading === apt.id}
                        >
                          {actionLoading === apt.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <>
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              Faltou
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => openRescheduleModal(apt)}
                          disabled={actionLoading === apt.id}
                          className="px-3 py-2 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-800 text-xs font-semibold transition-all hover:shadow-sm disabled:opacity-50 flex items-center gap-1.5 border border-blue-200"
                          title="Remarcar"
                          aria-label={`Remarcar agendamento de ${apt.name}`}
                        >
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          Remarcar
                        </button>
                      </>
                    )}

                    {(isCompleted || isAbsent || isCancelled) && (
                      <button
                        onClick={() => handleOpenDossierForAppointment(apt)}
                        className="px-3 py-2 rounded-xl bg-brand-primary-light hover:bg-brand-accent-light text-brand-text-primary text-xs font-semibold transition-all flex items-center gap-1.5 border border-brand-border"
                        aria-label={`Ver histórico de ${apt.name}`}
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        Histórico
                      </button>
                    )}

                    {isActive && canCancel && (
                      <button
                        onClick={() => cancelAppointment(apt)}
                        disabled={actionLoading === apt.id}
                        className="px-3 py-2 rounded-xl bg-brand-primary-light hover:bg-brand-accent-light text-brand-text-secondary hover:text-brand-text-primary text-xs font-semibold transition-all hover:shadow-sm disabled:opacity-50 flex items-center gap-1.5 border border-brand-border"
                        title="Cancelar"
                        aria-label={`Cancelar agendamento de ${apt.name}`}
                      >
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                        Cancelar
                      </button>
                    )}

                    <button
                      onClick={() => toggleCollapse(apt.id)}
                      className="p-2 rounded-lg hover:bg-brand-primary-light transition-colors text-brand-text-secondary hover:text-brand-text-primary"
                      title={collapsed ? 'Expandir' : 'Recolher'}
                      aria-label={collapsed ? 'Expandir detalhes' : 'Recolher detalhes'}
                      aria-expanded={!collapsed}
                    >
                      {collapsed ? (
                        <ChevronLeft className="w-4 h-4 -rotate-90" aria-hidden="true" />
                      ) : (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {!collapsed && (
                  <div className="mt-4 pt-4 border-t border-brand-border">
                    {isEditing ? (
                      <div className="bg-brand-primary-light p-3 rounded-xl border border-brand-border mb-3">
                        <p className="text-xs font-bold text-brand-text-primary mb-2 flex items-center gap-2">
                          <Edit3 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                          Editar status
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-brand-text-secondary mr-1">
                            Status atual: {STATUS_LABELS[status]}
                          </span>
                          <label htmlFor={`status-select-${apt.id}`} className="sr-only">
                            Novo status de {apt.name}
                          </label>
                          <select
                            id={`status-select-${apt.id}`}
                            defaultValue={status}
                            onChange={(e) => {
                              const newStatus = e.target.value as AppointmentStatus;
                              if (newStatus !== status) {
                                void updateAppointmentStatus(apt, newStatus);
                              }
                            }}
                            className="px-3 py-1.5 text-xs rounded-lg border border-brand-border bg-brand-bg-card text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30"
                          >
                            {ALL_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => setEditingStatus(null)}
                            className="px-3 py-1.5 text-xs font-medium text-brand-text-secondary hover:bg-brand-accent-light rounded-lg transition-colors"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => handleOpenDossierForAppointment(apt)}
                          className="px-3 py-1.5 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-medium transition-all hover:shadow-md flex items-center gap-1.5"
                          aria-label={
                            isCompleted || isCancelled || isAbsent
                              ? `Ver dossiê de ${apt.name}`
                              : `Atender ${apt.name}`
                          }
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {isCompleted || isCancelled || isAbsent ? 'Ver dossiê' : 'Atender'}
                        </button>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-brand-text-secondary">
                      {apt.profissionalId && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" aria-hidden="true" />
                          Profissional ID: {apt.profissionalId}
                        </span>
                      )}
                      {apt.scheduledDate && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" aria-hidden="true" />
                          {new Date(apt.scheduledDate).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                      {apt.id && (
                        <span className="font-mono text-[10px]">ID: {apt.id}</span>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 pt-4 border-t border-brand-border flex flex-wrap items-center gap-4 text-xs text-brand-text-secondary">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-slate-500" aria-hidden="true" />
          Pendente
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-blue-500" aria-hidden="true" />
          Confirmado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-amber-500" aria-hidden="true" />
          Em Atendimento
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-emerald-500" aria-hidden="true" />
          Realizado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-rose-500" aria-hidden="true" />
          Faltou
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-slate-400" aria-hidden="true" />
          Cancelado
        </span>

        {isCoordinator && (
          <span className="text-brand-text-accent ml-4 text-xs font-medium">
            Coordenadora · Acesso total
          </span>
        )}
        {isNurse && (
          <span className="text-blue-700 ml-4 text-xs font-medium">
            Enfermeira · Permissões administrativas
          </span>
        )}
        {isReceptionist && !isCoordinator && !isNurse && (
          <span className="text-emerald-700 ml-4 text-xs font-medium">
            Atendente · Ações básicas
          </span>
        )}
        <span className="text-brand-text-secondary ml-4 text-xs flex items-center gap-1">
          <Edit3 className="w-3 h-3" aria-hidden="true" />
          Editar status
        </span>
      </div>

      {rescheduleAppointment && (
        <RescheduleModal
          isOpen={!!rescheduleAppointment}
          onClose={closeRescheduleModal}
          appointment={rescheduleAppointment}
          onSuccess={handleRescheduleSuccess}
          currentUser={currentUser}
        />
      )}
    </main>
  );
};

export default VolunteerDashboard;