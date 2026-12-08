// src/components/modals/DossiePacienteModal/DossieToast.tsx

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface DossieToastProps {
  message: string | null;
  type: 'success' | 'error';
  onClose?: () => void;
}

export const DossieToast: React.FC<DossieToastProps> = ({ message, type, onClose }) => {
  if (!message) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        role="alert"
        aria-live="polite"
        className={`p-3 text-sm font-bold text-center flex items-center justify-center gap-2 ${
          type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
        }`}
      >
        {type === 'success' ? (
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
        ) : (
          <AlertCircle className="w-5 h-5" aria-hidden="true" />
        )}
        <span>{message}</span>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-2 text-white/70 hover:text-white transition-colors"
            aria-label="Fechar mensagem"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </motion.div>
    </AnimatePresence>
  );
};