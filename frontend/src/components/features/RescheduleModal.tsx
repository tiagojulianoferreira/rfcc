// src/components/features/RescheduleModal.tsx

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiService, BackendAvailableSlot } from '../../services/api';
import { Appointment, AppointmentStatus, RFCCUser } from '../../types';
import { mapFrontendStatusToBackend } from '../../constants/appointmentStatus';
import { formatDateDisplay, formatTimeDisplay } from '../../utils/masks';
import { useSpecialties } from '../../context/SpecialtiesContext';
import { ModalShell } from '../ui/ModalShell';
import { useAnnounce } from '../ui/LiveRegion';

interface RescheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment;
  onSuccess: () => void;
  currentUser?: RFCCUser;
}

export const RescheduleModal: React.FC<RescheduleModalProps> = ({
  isOpen,
  onClose,
  appointment,
  onSuccess,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(
    appointment.scheduledDate || new Date().toISOString().split('T')[0],
  );
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [selectedProfissionalId, setSelectedProfissionalId] = useState<number | undefined>(
    appointment.profissionalId,
  );
  const [availableSlots, setAvailableSlots] = useState<BackendAvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { specialties: especialidades, error: specialtiesError } = useSpecialties();
  const [selectedEspecialidadeId, setSelectedEspecialidadeId] = useState<number>(
    appointment.specialtyId || 1,
  );
  const announce = useAnnounce();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (
        especialidades.length > 0 &&
        !especialidades.some((item) => item.id === selectedEspecialidadeId)
      ) {
        setSelectedEspecialidadeId(appointment.specialtyId || especialidades[0].id);
      }
      if (specialtiesError) setError(specialtiesError);
    }
  }, [isOpen, especialidades, selectedEspecialidadeId, appointment.specialtyId, specialtiesError]);

  const fetchAvailableSlots = useCallback(async () => {
    if (!selectedDate || !selectedEspecialidadeId) {
      setAvailableSlots([]);
      return;
    }

    setLoadingSlots(true);
    setError(null);
    setSelectedTime('');

    try {
      const slots = await apiService.fetchAvailableSlots({
        especialidade_id: selectedEspecialidadeId,
        inicio: selectedDate,
        fim: selectedDate,
      });
      const available = slots.filter((s) => !s.ocupado);
      setAvailableSlots(available);
      if (available.length === 0) {
        setError('Nenhum horário disponível para esta data.');
      }
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[RescheduleModal] Erro ao carregar horários:', err);
      }
      setError('Erro ao carregar horários disponíveis.');
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedDate, selectedEspecialidadeId]);

  useEffect(() => {
    if (isOpen && selectedDate) {
      void fetchAvailableSlots();
    }
  }, [isOpen, selectedDate, selectedEspecialidadeId, fetchAvailableSlots]);

  const handleDateChange = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const isToday = selectedDate === new Date().toISOString().split('T')[0];

  const handleReschedule = async () => {
    if (!selectedTime) {
      setError('Selecione um horário para remarcar.');
      return;
    }
    if (!selectedProfissionalId) {
      setError('Selecione uma profissional para o atendimento.');
      return;
    }

    const currentDateDisplay = formatDateDisplay(appointment.scheduledDate || '', true);
    const newDateDisplay = formatDateDisplay(selectedDate, true);
    const currentTimeDisplay = formatTimeDisplay(appointment.scheduledTime);
    const newTimeDisplay = formatTimeDisplay(selectedTime);

    const confirmMessage =
      `Deseja remarcar o agendamento de ${appointment.name}?\n\n` +
      `Data atual: ${currentDateDisplay} às ${currentTimeDisplay}\n` +
      `Nova data: ${newDateDisplay} às ${newTimeDisplay}`;

    if (!window.confirm(confirmMessage)) return;

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const appointmentId =
        typeof appointment.id === 'string' ? parseInt(appointment.id) : appointment.id;

      const backendStatus = mapFrontendStatusToBackend('cancelled' as AppointmentStatus);
      const cancelResult = await apiService.updateAgendamentoStatus(
        appointmentId,
        backendStatus as 'cancelado',
      );

      if (!cancelResult.success) {
        throw new Error(cancelResult.error || 'Erro ao cancelar agendamento atual.');
      }

      const newAppointment = await apiService.createAgendamento({
        paciente_id:
          typeof appointment.id === 'string' ? parseInt(appointment.id) : appointment.id,
        nome: appointment.name || '',
        cpf: appointment.cpf || '',
        telefone: appointment.phone || '',
        especialidade_id: selectedEspecialidadeId,
        profissional_id: selectedProfissionalId,
        data: selectedDate,
        horario: selectedTime,
      });

      if (!newAppointment.success) {
        throw new Error(newAppointment.error || 'Erro ao criar novo agendamento.');
      }

      const successMessage =
        `Agendamento remarcado com sucesso.\n` +
        `Nova data: ${formatDateDisplay(selectedDate, true)} às ${selectedTime}`;

      setSuccess(successMessage);
      announce('Agendamento remarcado com sucesso.');

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 2000);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[RescheduleModal] Erro ao remarcar:', err);
      }
      setError(
        err instanceof Error ? err.message : 'Erro ao remarcar agendamento. Tente novamente.',
      );
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    setSuccess(null);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleClose}
      titleId="reschedule-modal-title"
      initialFocusRef={closeButtonRef}
      isBusy={submitting}
      className="max-w-2xl"
    >
      <div className="bg-brand-primary text-white p-5 flex justify-between items-center shrink-0">
        <div>
          <h2
            id="reschedule-modal-title"
            className="text-lg font-bold flex items-center gap-2"
          >
            <Calendar className="w-5 h-5 text-brand-accent" aria-hidden="true" />
            Remarcar Agendamento
          </h2>
          <p className="text-sm text-white/80 mt-0.5">
            {appointment.name} • {appointment.specialty || 'Atendimento Geral'}
          </p>
        </div>
        <button
          ref={closeButtonRef}
          onClick={handleClose}
          disabled={submitting}
          className="p-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-6 overflow-y-auto flex-1" aria-busy={submitting || loadingSlots}>
        <div className="bg-brand-primary-light rounded-xl p-4 mb-6 border border-brand-border">
          <p className="text-xs font-bold text-brand-text-secondary uppercase tracking-wider mb-2">
            Agendamento Atual
          </p>
          <div className="flex items-center gap-4 text-sm text-brand-text-primary">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
              {appointment.scheduledDate
                ? formatDateDisplay(appointment.scheduledDate, true)
                : 'Data não definida'}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
              {appointment.scheduledTime || '--:--'}
            </span>
            {appointment.profissionalNome && (
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
                {appointment.profissionalNome}
              </span>
            )}
          </div>
        </div>

        <div className="mb-4">
          <label
            htmlFor="reschedule-especialidade"
            className="block text-sm font-semibold text-brand-text-primary mb-1.5"
          >
            Especialidade *
          </label>
          <select
            id="reschedule-especialidade"
            value={selectedEspecialidadeId}
            onChange={(e) => setSelectedEspecialidadeId(Number(e.target.value))}
            disabled={loadingSlots || submitting}
            className="w-full px-4 py-2.5 rounded-xl border border-brand-border bg-brand-bg-page/60 text-sm text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong transition"
          >
            {especialidades.map((esp) => (
              <option key={esp.id} value={esp.id}>
                {esp.nome} ({esp.area_atuacao})
              </option>
            ))}
          </select>
        </div>

        <div className="mb-4">
          <label
            htmlFor="reschedule-date"
            className="block text-sm font-semibold text-brand-text-primary mb-1.5"
          >
            Nova Data *
          </label>
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleDateChange(-1)}
              disabled={submitting}
              className="p-2 rounded-lg border border-brand-border hover:bg-brand-primary-light transition-colors disabled:opacity-50"
              aria-label="Dia anterior"
            >
              <ChevronLeft className="w-4 h-4 text-brand-text-primary" aria-hidden="true" />
            </button>

            <div className="flex-1 text-center">
              <input
                id="reschedule-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                disabled={submitting}
                className="w-full px-4 py-2.5 rounded-xl border border-brand-border bg-brand-bg-page/60 text-sm text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong text-center transition"
              />
              {isToday && (
                <span className="text-xs font-medium text-brand-text-accent bg-brand-accent-light px-2 py-0.5 rounded-full inline-block mt-1 border border-brand-accent-border">
                  Hoje
                </span>
              )}
            </div>

            <button
              onClick={() => handleDateChange(1)}
              disabled={submitting}
              className="p-2 rounded-lg border border-brand-border hover:bg-brand-primary-light transition-colors disabled:opacity-50"
              aria-label="Próximo dia"
            >
              <ChevronRight className="w-4 h-4 text-brand-text-primary" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mb-4">
          <span className="block text-sm font-semibold text-brand-text-primary mb-1.5">
            Horários Disponíveis *
          </span>

          {loadingSlots ? (
            <div className="flex items-center justify-center py-8 text-brand-text-secondary">
              <Loader2 className="w-6 h-6 animate-spin mr-2" aria-hidden="true" />
              Carregando horários...
            </div>
          ) : availableSlots.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
              {availableSlots.map((slot) => {
                const isSelected =
                  selectedTime === slot.horario &&
                  selectedProfissionalId === slot.profissional.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      setSelectedTime(slot.horario);
                      setSelectedProfissionalId(slot.profissional.id);
                      setError(null);
                    }}
                    disabled={submitting}
                    aria-pressed={isSelected}
                    className={`p-3 rounded-xl border text-sm transition-all text-left ${
                      isSelected
                        ? 'border-brand-accent-strong bg-brand-accent-light ring-2 ring-brand-accent-strong/30'
                        : 'border-brand-border hover:border-brand-accent-border hover:bg-brand-primary-light'
                    } ${submitting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <div className="font-mono font-bold text-brand-primary">{slot.horario}</div>
                    <div className="text-xs text-brand-text-secondary truncate">
                      {slot.profissional.nome}
                    </div>
                    <div className="text-xs text-emerald-700">
                      {slot.vagas_disponiveis} vaga(s)
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-6 text-sm text-amber-800 bg-amber-50 rounded-xl border border-amber-200">
              <AlertCircle className="w-5 h-5 mx-auto mb-2 text-amber-600" aria-hidden="true" />
              Nenhum horário disponível para esta data.
              <br />
              <span className="text-xs text-brand-text-secondary">
                Tente selecionar outra data ou especialidade.
              </span>
            </div>
          )}
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-3 bg-rose-50 text-rose-700 rounded-xl text-sm flex items-start gap-2 border border-rose-200"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </motion.div>
          )}

          {success && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-3 bg-emerald-50 text-emerald-800 rounded-xl text-sm flex items-start gap-2 border border-emerald-200 whitespace-pre-line"
              role="status"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{success}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedTime && (
          <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-200 mb-4">
            <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">
              Novo Agendamento
            </p>
            <div className="flex items-center gap-4 text-sm text-emerald-900">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                {formatDateDisplay(selectedDate, true)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                {selectedTime}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="p-5 border-t border-brand-border bg-brand-primary-light flex justify-end gap-3 shrink-0">
        <button
          onClick={handleClose}
          disabled={submitting}
          className="px-5 py-2.5 text-sm font-medium text-brand-text-secondary hover:bg-brand-accent-light rounded-xl transition-colors disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          onClick={handleReschedule}
          disabled={!selectedTime || !selectedProfissionalId || submitting || loadingSlots}
          aria-busy={submitting}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
            !selectedTime || !selectedProfissionalId || submitting || loadingSlots
              ? 'bg-slate-400 text-white cursor-not-allowed'
              : 'bg-brand-primary hover:bg-brand-primary-hover text-white shadow-md hover:shadow-lg'
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Remarcando...
            </>
          ) : (
            <>
              <Calendar className="w-4 h-4" aria-hidden="true" />
              Confirmar Remarcação
            </>
          )}
        </button>
      </div>
    </ModalShell>
  );
};

export default RescheduleModal;