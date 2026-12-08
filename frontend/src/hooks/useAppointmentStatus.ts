import { useMemo } from 'react';
import { AppointmentStatus } from '../types';
import {
  getStatusConfig,
  getStatusLabel,
  getBackendValue,
  isActiveAppointmentStatus,
  isFinalAppointmentStatus,
  isBookableAppointmentStatus,
  APPOINTMENT_STATUS_CONFIG,
} from '../constants/appointmentStatus';

interface UseAppointmentStatusReturn {
  label: string;
  badgeClass: string;
  iconName: string;
  backendValue: string;
  config: ReturnType<typeof getStatusConfig>;
  isActive: boolean;
  isFinal: boolean;
  isBookable: boolean;
  isPending: boolean;
  isConfirmed: boolean;
  isInProgress: boolean;
  isCompleted: boolean;
  isMissed: boolean;
  isCancelled: boolean;
}

export const useAppointmentStatus = (
  status: AppointmentStatus
): UseAppointmentStatusReturn => {
  return useMemo(() => {
    const config = getStatusConfig(status);
    
    return {
      label: config.label,
      badgeClass: config.badgeClass,
      iconName: config.iconName,
      backendValue: config.backendValue,
      config,
      isActive: isActiveAppointmentStatus(status),
      isFinal: isFinalAppointmentStatus(status),
      isBookable: isBookableAppointmentStatus(status),
      isPending: status === 'pending',
      isConfirmed: status === 'confirmed',
      isInProgress: status === 'in_progress',
      isCompleted: status === 'completed',
      isMissed: status === 'missed',
      isCancelled: status === 'cancelled',
    };
  }, [status]);
};

interface UseStatusListReturn {
  statuses: AppointmentStatus[];
  activeStatuses: AppointmentStatus[];
  finalStatuses: AppointmentStatus[];
  getLabel: (status: AppointmentStatus) => string;
  getConfig: (status: AppointmentStatus) => ReturnType<typeof getStatusConfig>;
}

export const useStatusList = (): UseStatusListReturn => {
  return useMemo(() => ({
    statuses: Object.keys(APPOINTMENT_STATUS_CONFIG) as AppointmentStatus[],
    activeStatuses: ['pending', 'confirmed', 'in_progress'],
    finalStatuses: ['completed', 'missed', 'cancelled'],
    getLabel: getStatusLabel,
    getConfig: getStatusConfig,
  }), []);
};
