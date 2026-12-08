// src/shells/AuthenticatedShell.tsx

/**
 * @file AuthenticatedShell.tsx
 * @description Shell da aplicação para usuários autenticados.
 * 
 * Responsabilidades:
 * - Renderizar DashboardLayout
 * - Compor features por tab
 * - Aplicar PermissionGate
 * - Montar o DossiePacienteModal global
 */

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';

import { DashboardLayout } from '../components/layout/DashboardLayout';
import { PermissionGate } from '../components/access/PermissionGate';
import { AccessDenied } from '../components/access/AccessDenied';

import AppointmentSystem from '../components/features/AppointmentSystem';
import { VolunteerDashboard } from '../components/dashboards/VolunteerDashboard';
import { PatientRegistration } from '../components/PatientRegistration';
import { Apresentacao } from '../components/Apresentacao';
import { RelatoriosGestao } from '../components/RelatoriosGestao';
import { GestaoProcedimentos } from '../components/GestaoProcedimentos';
import { EspecialidadesGestao } from '../components/EspecialidadesGestao';
import AgendaGestao from '../components/features/AgendaGestao';
import { UsuariosGestao } from '../components/features/UsuariosGestao';
import { DossiePacienteModal } from '../components/modals/DossiePacienteModal';

import { useAppNavigation } from '../context/NavigationContext';
import { usePatientDossier, type DossierTab } from '../context/PatientDossierContext';
import { usePatients } from '../context/PatientsContext';
import { useAppointments } from '../hooks/useAppointments';

import { AccountSettings } from '../components/account/AccountSettings';

import { RFCCUser, UserRegistration } from '../types';

interface AuthenticatedShellProps {
  currentUser: RFCCUser;
  onLogout: () => void;
}

export const AuthenticatedShell: React.FC<AuthenticatedShellProps> = ({
  currentUser,
  onLogout,
}) => {
  const { currentTab, setCurrentTab } = useAppNavigation();
  const dossier = usePatientDossier();
  const appointmentsState = useAppointments();
  const {
    patients,
    addPatient,
    updatePatient,
    removePatient,
  } = usePatients();

  // ✅ Sem `as never` — tipos unificados via PatientDossierContext
  const handleOpenDossie = (
    paciente: UserRegistration,
    tab: DossierTab = 'atendimento',
    agendamentoId: number | null = null,
  ) => {
    dossier.openDossier(paciente, {
      tab,
      appointmentId: agendamentoId,
    });
  };

  return (
    <DashboardLayout
      currentTab={currentTab}
      setCurrentTab={setCurrentTab}
      currentUser={currentUser}
      onLogout={onLogout}
      onOpenDossie={handleOpenDossie}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={String(currentTab)}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="w-full h-full"
        >
          {renderTabContent({
            currentTab,
            currentUser,
            onLogout,
            appointmentsState,
            patients,
            addPatient,
            updatePatient,
            removePatient,
            handleOpenDossie,
            setCurrentTab,
          })}
        </motion.div>
      </AnimatePresence>

      <DossiePacienteModal
        isOpen={dossier.isOpen}
        onClose={dossier.closeDossier}
        paciente={dossier.selectedPatient}
        currentUser={currentUser}
        agendamentoId={dossier.appointmentId}
        initialTab={dossier.initialTab}
        onSuccessRefresh={appointmentsState.refresh}
      />
    </DashboardLayout>
  );
};

// ============================================================================
// RENDERIZAÇÃO POR TAB
// ============================================================================

interface RenderTabContentProps {
  currentTab: string;
  currentUser: RFCCUser;
  onLogout: () => void;
  appointmentsState: ReturnType<typeof useAppointments>;
  patients: UserRegistration[];
  addPatient: (patient: UserRegistration) => void;
  updatePatient: (patient: UserRegistration) => void;
  removePatient: (id: string) => void;
  // ✅ Tipo unificado — sem `as never`
  handleOpenDossie: (
    paciente: UserRegistration,
    tab?: DossierTab,
    agendamentoId?: number | null,
  ) => void;
  setCurrentTab: (tab: string) => void;
}

function renderTabContent({
  currentTab,
  currentUser,
  onLogout,
  appointmentsState,
  patients,
  addPatient,
  updatePatient,
  removePatient,
  handleOpenDossie,
  setCurrentTab,
}: RenderTabContentProps) {
  switch (currentTab) {
    case 'agendamentos':
      return (
        <AppointmentSystem
          appointments={appointmentsState.appointments}
          setAppointments={appointmentsState.setAppointments}
          currentUser={currentUser}
          addCompletedCount={appointmentsState.incrementCompleted}
        />
      );

    case 'cadastros':
      return (
        <PatientRegistration
          currentUser={currentUser}
          registrations={patients}
          appointments={appointmentsState.appointments}
          onAddRegistration={addPatient}
          onUpdateRegistration={updatePatient}
          onDeleteRegistration={removePatient}
          onOpenDossie={handleOpenDossie}
        />
      );

    case 'dashboard':
      return currentUser.role === 'patient' ? (
        <PatientRestrictedArea onBack={() => setCurrentTab('agendamentos')} />
      ) : (
        <VolunteerDashboard
          appointments={appointmentsState.appointments}
          setAppointments={appointmentsState.setAppointments}
          currentUser={currentUser}
          onLogout={onLogout}
          onOpenDossie={handleOpenDossie}
          onRefreshAppointments={appointmentsState.refresh}
        />
      );

    case 'relatorios':
      return (
        <PermissionGate
          currentUser={currentUser}
          permission="view_reports"
          fallback={<AccessDenied onBack={() => setCurrentTab('agendamentos')} />}
        >
          <RelatoriosGestao />
        </PermissionGate>
      );

    case 'gestao':
      return (
        <PermissionGate
          currentUser={currentUser}
          permission="manage_procedures"
          fallback={<AccessDenied onBack={() => setCurrentTab('agendamentos')} />}
        >
          <GestaoProcedimentos />
        </PermissionGate>
      );

    case 'especialidades':
      return (
        <PermissionGate
          currentUser={currentUser}
          permission="manage_specialties"
          fallback={<AccessDenied onBack={() => setCurrentTab('agendamentos')} />}
        >
          <EspecialidadesGestao />
        </PermissionGate>
      );

    case 'agendaGestao':
      return (
        <PermissionGate
          currentUser={currentUser}
          permission="manage_agendas"
          fallback={<AccessDenied onBack={() => setCurrentTab('agendamentos')} />}
        >
          <AgendaGestao demoMode={false} />
        </PermissionGate>
      );

    case 'usuarios':
      return (
        <PermissionGate
          currentUser={currentUser}
          permission="manage_volunteers"
          fallback={<AccessDenied onBack={() => setCurrentTab('agendamentos')} />}
        >
          <UsuariosGestao />
        </PermissionGate>
      );

    case 'apresentacao':
      return <Apresentacao onBack={() => setCurrentTab('agendamentos')} />;
    
    case 'conta':
      return <AccountSettings />;

    default:
      return null;
  }
}

// ============================================================================
// ÁREA RESTRITA PARA PACIENTES
// ============================================================================

const PatientRestrictedArea: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="bg-white p-8 rounded-2xl border border-slate-100 text-center space-y-4 max-w-md mx-auto my-12 shadow-sm font-sans">
    <Heart className="w-12 h-12 text-[#EA4A7A] mx-auto animate-pulse" />
    <h3 className="text-lg font-extrabold text-[#1D2E60]">Área Restrita Administrativa</h3>
    <p className="text-xs text-slate-500 leading-relaxed">
      Acesso exclusivo para voluntárias ativas e equipe clínica da RFCC Tubarão.
    </p>
    <button
      onClick={onBack}
      className="py-2.5 px-6 bg-[#1D2E60] text-white text-xs font-bold uppercase rounded-xl hover:bg-[#15224a] transition inline-block cursor-pointer font-sans"
    >
      Voltar para Agendamentos
    </button>
  </div>
);