// src/components/modals/DossiePacienteModal/index.tsx

import React, { useState, useEffect, useRef } from 'react';
import { UserRegistration, RFCCUser, Appointment } from '../../../types';
import { cleanId, normalizeTab } from '../../../utils/mappers';
import { BackendAgendamento } from '../../../services/api';
import { RescheduleModal } from '../../features/RescheduleModal';
import { ModalShell } from '../../ui/ModalShell';
import { useAnnounce } from '../../ui/LiveRegion';
import { DossierTab, DossiePacienteModalProps } from './types';
import { useDossieData } from './hooks/useDossieData';
import { DossieHeader } from './DossieHeader';
import { DossieTabs } from './DossieTabs';
import { DossieToast } from './DossieToast';
import { AtendimentoTab } from './tabs/AtendimentoTab';
import { LaudosTab } from './tabs/LaudosTab';
import { AgendamentosTab } from './tabs/AgendamentosTab';
import { CadastralTab } from './tabs/CadastralTab';

export const DossiePacienteModal: React.FC<DossiePacienteModalProps> = ({
  isOpen,
  onClose,
  paciente,
  currentUser,
  agendamentoId = null,
  initialTab = 'atendimento',
  onSuccessRefresh,
}) => {
  const isClinico = currentUser.role === 'coordinator' || currentUser.role === 'nurse';
  const pacienteIdClean = cleanId(paciente?.id);
  const announce = useAnnounce();

  const [activeTab, setActiveTab] = useState<DossierTab>(
    isClinico ? normalizeTab(initialTab) : 'cadastral',
  );
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [rescheduleAppointment, setRescheduleAppointment] = useState<Appointment | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    announce(message);
    setTimeout(() => setToast(null), 3500);
  };

  const handleCloseRescheduleModal = () => {
    setRescheduleAppointment(null);
  };

  const handleRescheduleSuccess = () => {
    refreshAgendamentos();
    if (onSuccessRefresh) onSuccessRefresh();
    showToast('Agendamento remarcado.', 'success');
  };

  const handleOpenRescheduleModal = (agendamento: BackendAgendamento) => {
    const appointment: Appointment = {
      id: agendamento.id,
      name: paciente?.name || '',
      cpf: paciente?.cpf || '',
      phone: paciente?.phone || '',
      scheduledDate: agendamento.data,
      scheduledTime: agendamento.horario,
      status: agendamento.status as Appointment['status'],
      specialty: agendamento.especialidade?.nome,
      profissionalId: agendamento.profissional_id,
      profissionalNome: agendamento.profissional_id
        ? `ID: ${agendamento.profissional_id}`
        : undefined,
      isPartial: paciente?.isPartial || false,
    };
    setRescheduleAppointment(appointment);
  };

  const {
    historicoProntuario,
    procedimentosDisponiveis,
    procedimentosSelecionados,
    setProcedimentosSelecionados,
    descricaoClinica,
    setDescricaoClinica,
    dataNascimentoForm,
    setDataNascimentoForm,
    isLoadingProntuario,
    isSubmittingProntuario,
    templates,
    selectedTemplateId,
    setSelectedTemplateId,
    dadosDinamicos,
    cadastralData,
    setCadastralData,
    isSubmittingCadastral,
    historicoPreventivos,
    isLoadingPreventivos,
    agendamentosPaciente,
    isLoadingAgendamentos,
    agendamentosError,
    dataAtendimento,
    setDataAtendimento,
    pacienteOncologico,
    setPacienteOncologico,
    currentTemplate,
    handleDynamicFieldChange,
    handleSalvarProntuario,
    handleSalvarCadastral,
    loadDossieData,
    refreshAgendamentos,
  } = useDossieData({
    paciente,
    pacienteIdClean,
    isOpen,
    isClinico,
    agendamentoId,
    showToast,
    onSuccessRefresh,
  });

  useEffect(() => {
    if (isOpen && pacienteIdClean) {
      loadDossieData(activeTab);
    }
  }, [activeTab, isOpen, pacienteIdClean, loadDossieData]);

  if (!isOpen || !paciente) return null;

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        titleId="dossie-paciente-title"
        initialFocusRef={closeButtonRef}
        isBusy={isSubmittingProntuario || isSubmittingCadastral}
      >
        <DossieToast
          message={toast?.message || null}
          type={toast?.type || 'success'}
          onClose={() => setToast(null)}
        />

        <DossieHeader
          paciente={paciente}
          cadastralData={cadastralData}
          onClose={onClose}
          closeButtonRef={closeButtonRef}
        />

        <DossieTabs
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isClinico={isClinico}
        />

        <div className="p-6 md:p-8 overflow-y-auto flex-1 text-left bg-brand-bg-page">
          {activeTab === 'atendimento' && isClinico && (
            <AtendimentoTab
              paciente={paciente}
              isSubmitting={isSubmittingProntuario}
              isLoading={isLoadingProntuario}
              descricaoClinica={descricaoClinica}
              setDescricaoClinica={setDescricaoClinica}
              procedimentosDisponiveis={procedimentosDisponiveis}
              procedimentosSelecionados={procedimentosSelecionados}
              setProcedimentosSelecionados={setProcedimentosSelecionados}
              templates={templates}
              selectedTemplateId={selectedTemplateId}
              setSelectedTemplateId={setSelectedTemplateId}
              currentTemplate={currentTemplate}
              dadosDinamicos={dadosDinamicos}
              handleDynamicFieldChange={handleDynamicFieldChange}
              pacienteOncologico={pacienteOncologico}
              setPacienteOncologico={setPacienteOncologico}
              dataAtendimento={dataAtendimento}
              setDataAtendimento={setDataAtendimento}
              dataNascimentoForm={dataNascimentoForm}
              setDataNascimentoForm={setDataNascimentoForm}
              cadastralData={cadastralData}
              setCadastralData={setCadastralData}
              historicoProntuario={historicoProntuario}
              agendamentosPaciente={agendamentosPaciente}
              handleSalvarProntuario={handleSalvarProntuario}
            />
          )}

          {activeTab === 'laudos' && isClinico && (
            <LaudosTab
              historicoPreventivos={historicoPreventivos}
              isLoading={isLoadingPreventivos}
            />
          )}

          {activeTab === 'agendamentos' && isClinico && (
            <AgendamentosTab
              agendamentos={agendamentosPaciente}
              isLoading={isLoadingAgendamentos}
              error={agendamentosError}
              onRefresh={refreshAgendamentos}
              onOpenDossieAtendimento={() => setActiveTab('atendimento')}
              onReschedule={handleOpenRescheduleModal}
            />
          )}

          {activeTab === 'cadastral' && (
            <CadastralTab
              cadastralData={cadastralData}
              setCadastralData={setCadastralData}
              isSubmitting={isSubmittingCadastral}
              handleSalvarCadastral={handleSalvarCadastral}
            />
          )}
        </div>
      </ModalShell>

      {rescheduleAppointment && (
        <RescheduleModal
          isOpen={!!rescheduleAppointment}
          onClose={handleCloseRescheduleModal}
          appointment={rescheduleAppointment}
          onSuccess={handleRescheduleSuccess}
          currentUser={currentUser}
        />
      )}
    </>
  );
};

export default DossiePacienteModal;