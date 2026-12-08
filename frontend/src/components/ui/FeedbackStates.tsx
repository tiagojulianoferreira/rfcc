// src/components/ui/FeedbackStates.tsx

import React from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, RefreshCw } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  onRetry?: () => void;
}

const alertStyles: Record<AlertVariant, { icon: React.ReactNode; classes: string }> = {
  info: { icon: <Info size={18} aria-hidden="true" />, classes: 'bg-blue-50 text-blue-800 border-blue-200' },
  success: { icon: <CheckCircle2 size={18} aria-hidden="true" />, classes: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  warning: { icon: <AlertCircle size={18} aria-hidden="true" />, classes: 'bg-amber-50 text-amber-900 border-amber-200' },
  error: { icon: <AlertCircle size={18} aria-hidden="true" />, classes: 'bg-rose-50 text-rose-800 border-rose-200' },
};

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  onRetry,
}) => {
  const style = alertStyles[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : undefined}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style.classes}`}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold mb-0.5">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 shrink-0 text-xs font-bold underline underline-offset-2"
        >
          <RefreshCw size={14} aria-hidden="true" />
          Tentar novamente
        </button>
      )}
    </div>
  );
};

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  action,
}) => (
  <div className="rounded-2xl border border-dashed border-brand-border bg-brand-bg-card px-6 py-10 text-center">
    {icon && (
      <div className="text-brand-text-secondary flex justify-center mb-3" aria-hidden="true">
        {icon}
      </div>
    )}
    <h2 className="text-base font-bold text-brand-primary">{title}</h2>
    {description && (
      <p className="text-sm text-brand-text-secondary mt-2 max-w-md mx-auto">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface LoadingStateProps {
  label?: string;
  compact?: boolean;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = 'Carregando informações...',
  compact = false,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`flex items-center justify-center gap-2 text-sm text-brand-text-secondary ${
      compact ? 'py-4' : 'py-12'
    }`}
  >
    <Loader2 size={18} className="animate-spin text-brand-text-accent" aria-hidden="true" />
    <span>{label}</span>
  </div>
);