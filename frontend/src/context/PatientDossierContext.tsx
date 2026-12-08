// src/context/PatientDossierContext.tsx

/**
 * @file PatientDossierContext.tsx
 * @description Contexto global do dossiê de paciente.
 * 
 * Permite que qualquer componente dentro do shell autenticado abra o modal
 * de dossiê, sem precisar receber handlers por props.
 * 
 * O tipo `DossierTab` é importado diretamente do modal para garantir que
 * o contexto e o modal falem a mesma linguagem.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { UserRegistration } from '../types';
import type { DossierTab } from '../components/modals/DossiePacienteModal/types';

// ✅ Re-exporta o tipo canônico para conveniência dos consumidores
export type { DossierTab };

interface OpenDossierOptions {
  tab?: DossierTab;
  appointmentId?: number | null;
}

interface PatientDossierContextValue {
  selectedPatient: UserRegistration | null;
  isOpen: boolean;
  appointmentId: number | null;
  initialTab: DossierTab;
  openDossier: (patient: UserRegistration, options?: OpenDossierOptions) => void;
  closeDossier: () => void;
}

const PatientDossierContext = createContext<PatientDossierContextValue | undefined>(
  undefined,
);

// ✅ Valor padrão alinhado com os valores aceitos pelo modal
const DEFAULT_TAB: DossierTab = 'atendimento';

export const PatientDossierProvider: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  const [selectedPatient, setSelectedPatient] = useState<UserRegistration | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [appointmentId, setAppointmentId] = useState<number | null>(null);
  const [initialTab, setInitialTab] = useState<DossierTab>(DEFAULT_TAB);

  const openDossier = useCallback(
    (patient: UserRegistration, options: OpenDossierOptions = {}) => {
      setSelectedPatient(patient);
      setInitialTab(options.tab ?? DEFAULT_TAB);
      setAppointmentId(options.appointmentId ?? null);
      setIsOpen(true);
    },
    [],
  );

  const closeDossier = useCallback(() => {
    setIsOpen(false);
    setSelectedPatient(null);
    setAppointmentId(null);
    setInitialTab(DEFAULT_TAB);
  }, []);

  const value = useMemo<PatientDossierContextValue>(
    () => ({
      selectedPatient,
      isOpen,
      appointmentId,
      initialTab,
      openDossier,
      closeDossier,
    }),
    [selectedPatient, isOpen, appointmentId, initialTab, openDossier, closeDossier],
  );

  return (
    <PatientDossierContext.Provider value={value}>
      {children}
    </PatientDossierContext.Provider>
  );
};

export function usePatientDossier(): PatientDossierContextValue {
  const context = useContext(PatientDossierContext);
  if (!context) {
    throw new Error('usePatientDossier deve ser usado dentro de PatientDossierProvider.');
  }
  return context;
}