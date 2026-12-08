// src/components/ui/ModalShell.tsx

/**
 * @file ModalShell.tsx
 * @description Estrutura base de diálogo modal com foco, Escape e clique fora.
 *
 * Aplica:
 * - role="dialog", aria-modal, aria-labelledby
 * - focus trap via useFocusTrap
 * - fechamento por Escape
 * - fechamento por clique no véu (configurável)
 * - bloqueio de rolagem do body
 *
 * O consumidor passa o conteúdo interno como children e um título com id.
 */

import React, { useRef, type ReactNode, type RefObject } from 'react';
import { motion } from 'framer-motion';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  titleId: string;
  children: ReactNode;
  /** Clique no véu fecha. Padrão: true. */
  closeOnBackdrop?: boolean;
  /** Desabilita fechamento quando uma operação está em andamento. */
  isBusy?: boolean;
  /** Referência opcional para o elemento que deve receber foco inicial. */
  initialFocusRef?: RefObject<HTMLElement>;
  /** Classes adicionais no card. */
  className?: string;
  /** Rótulo acessível do diálogo, quando não há título visível. */
  ariaLabel?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  titleId,
  children,
  closeOnBackdrop = true,
  isBusy = false,
  initialFocusRef,
  className = '',
  ariaLabel,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useFocusTrap({
    active: isOpen,
    containerRef: cardRef,
    onEscape: () => {
      if (!isBusy) onClose();
    },
    initialFocusRef,
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-slate-900/60 backdrop-blur-sm font-sans"
      role="presentation"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        if (isBusy) return;
        if (closeOnBackdrop) onClose();
      }}
    >
      <motion.div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={ariaLabel}
        tabIndex={-1}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        className={`bg-brand-bg-page w-full max-w-6xl rounded-2xl shadow-2xl border border-brand-border flex flex-col overflow-hidden max-h-[90vh] ${className}`}
      >
        {children}
      </motion.div>
    </div>
  );
};