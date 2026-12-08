// src/components/StatusBadge.tsx
import React from 'react';
import { 
  Clock, 
  Play, 
  Check, 
  XCircle, 
  Ban, 
  CheckCircle 
} from 'lucide-react';
import { AppointmentStatus } from '../types';
import { 
  getStatusConfig,
  isValidAppointmentStatus 
} from '../constants/appointmentStatus';

// ============================================================================
// MAPEAMENTO DE ÍCONES
// ============================================================================

const iconMap = {
  Clock,
  Play,
  Check,
  XCircle,
  Ban,
  CheckCircle,
};

type IconName = keyof typeof iconMap;

const getIcon = (iconName: string) => {
  return iconMap[iconName as IconName] || Clock;
};

// ============================================================================
// TIPOS DO COMPONENTE
// ============================================================================

export interface StatusBadgeProps {
  /** Status do agendamento */
  status: AppointmentStatus;
  /** Exibir ícone (padrão: true) */
  showIcon?: boolean;
  /** Classes CSS adicionais */
  className?: string;
  /** Tamanho do badge */
  size?: 'sm' | 'md' | 'lg';
  /** Exibir apenas o ícone (sem texto) */
  iconOnly?: boolean;
  /** Permitir clique */
  onClick?: () => void;
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  showIcon = true,
  className = '',
  size = 'md',
  iconOnly = false,
  onClick,
}) => {
  // Validar status
  if (!isValidAppointmentStatus(status)) {
    return (
      <span className="text-red-500 text-xs font-medium">
        Status inválido
      </span>
    );
  }

  const config = getStatusConfig(status);
  const Icon = getIcon(config.iconName);

  // Classes de tamanho
  const sizeClasses = {
    sm: {
      container: 'px-2 py-0.5 text-xs',
      icon: 'w-3 h-3',
    },
    md: {
      container: 'px-2.5 py-0.5 text-xs',
      icon: 'w-3.5 h-3.5',
    },
    lg: {
      container: 'px-3 py-1 text-sm',
      icon: 'w-4 h-4',
    },
  };

  const selectedSize = sizeClasses[size];

  // Classes base
  const baseClasses = `
    inline-flex items-center justify-center
    rounded-full font-medium border
    ${selectedSize.container}
    ${config.badgeClass}
    ${onClick ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''}
    ${className}
  `;

  // Conteúdo do badge
  const content = (
    <>
      {showIcon && Icon && (
        <Icon className={selectedSize.icon} />
      )}
      {!iconOnly && config.label}
    </>
  );

  // Se tiver onClick, renderizar como botão
  if (onClick) {
    return (
      <button
        type="button"
        className={baseClasses}
        onClick={onClick}
        aria-label={`Status: ${config.label}`}
      >
        {content}
      </button>
    );
  }

  // Renderizar como span
  return (
    <span 
      className={baseClasses}
      aria-label={`Status: ${config.label}`}
    >
      {content}
    </span>
  );
};

// ============================================================================
// VARIANTES DO COMPONENTE
// ============================================================================

/**
 * Versão apenas com ícone (sem texto)
 */
export const StatusIcon: React.FC<Omit<StatusBadgeProps, 'iconOnly'>> = (props) => {
  return <StatusBadge {...props} iconOnly showIcon />;
};

/**
 * Versão simplificada (apenas texto, sem ícone)
 */
export const StatusLabel: React.FC<Omit<StatusBadgeProps, 'showIcon'>> = (props) => {
  return <StatusBadge {...props} showIcon={false} />;
};

/**
 * Versão memoizada para performance
 */
export const MemoizedStatusBadge = React.memo(StatusBadge);

// ============================================================================
// EXPORT DEFAULT
// ============================================================================

export default StatusBadge;