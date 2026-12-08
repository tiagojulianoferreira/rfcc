// src/config/navigation.ts

import {
  BarChart3,
  Calendar,
  CalendarClock,
  LayoutDashboard,
  Settings,
  Stethoscope,
  UserCircle,
  Users,
  UserPlus,
  Info,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { canAccess, type Permission, type UserRole } from '../utils/permissions';

export type NavigationSection = 'atendimento' | 'administrativo' | 'geral';

export interface NavigationItem {
  id: string;
  label: string;
  icon: LucideIcon;
  section: NavigationSection;
  permission: Permission;
  order: number;
}

export const navigationItems: NavigationItem[] = [
  {
    id: 'agendamentos',
    label: 'Agendamentos',
    icon: Calendar,
    section: 'atendimento',
    permission: 'create_appointment',
    order: 1,
  },
  {
    id: 'cadastros',
    label: 'Pacientes',
    icon: UserPlus,
    section: 'atendimento',
    permission: 'view_patients',
    order: 2,
  },
  {
    id: 'dashboard',
    label: 'Fila de Triagem',
    icon: LayoutDashboard,
    section: 'atendimento',
    permission: 'view_queue',
    order: 3,
  },
  {
    id: 'relatorios',
    label: 'Relatórios',
    icon: BarChart3,
    section: 'administrativo',
    permission: 'view_reports',
    order: 1,
  },
  {
    id: 'gestao',
    label: 'Procedimentos',
    icon: Settings,
    section: 'administrativo',
    permission: 'manage_procedures',
    order: 2,
  },
  {
    id: 'especialidades',
    label: 'Especialidades',
    icon: Stethoscope,
    section: 'administrativo',
    permission: 'manage_specialties',
    order: 3,
  },
  {
    id: 'agendaGestao',
    label: 'Agendas',
    icon: CalendarClock,
    section: 'administrativo',
    permission: 'manage_agendas',
    order: 4,
  },
  {
    id: 'usuarios',
    label: 'Usuários',
    icon: Users,
    section: 'administrativo',
    permission: 'manage_volunteers',
    order: 5,
  },
  {
    id: 'apresentacao',
    label: 'Sobre o projeto',
    icon: Info,
    section: 'geral',
    permission: 'view_own_appointments',
    order: 1,
  },
  {
    id: 'conta',
    label: 'Minha Conta',
    icon: UserCircle,
    section: 'geral',
    permission: 'view_own_appointments',
    order: 2,
  },
];

export const SECTION_LABELS: Record<NavigationSection, string> = {
  atendimento: 'Atendimento',
  administrativo: 'Administrativo',
  geral: 'Geral',
};

export const SECTION_ORDER: NavigationSection[] = [
  'atendimento',
  'administrativo',
  'geral',
];

export interface NavigationSectionView {
  section: NavigationSection;
  label: string;
  items: NavigationItem[];
}

export function getVisibleSections(
  role: UserRole | undefined,
): NavigationSectionView[] {
  return SECTION_ORDER
    .map((section) => ({
      section,
      label: SECTION_LABELS[section],
      items: navigationItems
        .filter((item) => item.section === section)
        .filter((item) => canAccess(role, item.permission))
        .sort((a, b) => a.order - b.order),
    }))
    .filter((group) => group.items.length > 0);
}