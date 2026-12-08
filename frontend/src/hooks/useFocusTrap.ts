// src/hooks/useFocusTrap.ts

/**
 * @file useFocusTrap.ts
 * @description Hook de foco para diálogos modais.
 *
 * Responsabilidades:
 * - Prender o foco dentro do container enquanto o diálogo está aberto.
 * - Devolver o foco ao elemento que abriu o diálogo quando ele fecha.
 * - Permitir fechar por Escape.
 * - Bloquear a rolagem do documento enquanto o diálogo está aberto.
 *
 * Uso:
 *   const containerRef = useRef<HTMLDivElement>(null);
 *   useFocusTrap({ active: isOpen, containerRef, onEscape: onClose });
 */

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTORS = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface UseFocusTrapOptions {
  active: boolean;
  containerRef: RefObject<HTMLElement>;
  onEscape?: () => void;
  /** Elemento que deve receber foco ao abrir. Padrão: primeiro focável. */
  initialFocusRef?: RefObject<HTMLElement>;
  /** Restaura o foco ao elemento anterior ao fechar. Padrão: true. */
  restoreFocus?: boolean;
  /** Bloqueia a rolagem do body enquanto ativo. Padrão: true. */
  lockScroll?: boolean;
}

export function useFocusTrap({
  active,
  containerRef,
  onEscape,
  initialFocusRef,
  restoreFocus = true,
  lockScroll = true,
}: UseFocusTrapOptions): void {
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusables = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS)).filter(
        (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1 && el.offsetParent !== null,
      );

    const focusInitial = () => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
        return;
      }
      const [first] = focusables();
      if (first) {
        first.focus();
        return;
      }
      container.focus();
    };

    const previousOverflow = document.body.style.overflow;
    if (lockScroll) {
      document.body.style.overflow = 'hidden';
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onEscape) {
        event.stopPropagation();
        onEscape();
        return;
      }
      if (event.key !== 'Tab') return;

      const elements = focusables();
      if (elements.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = elements[0];
      const last = elements[elements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (activeElement === first || !container.contains(activeElement)) {
          event.preventDefault();
          last.focus();
        }
        return;
      }
      if (activeElement === last || !container.contains(activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    const focusTimer = window.setTimeout(focusInitial, 0);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      window.clearTimeout(focusTimer);
      if (lockScroll) {
        document.body.style.overflow = previousOverflow;
      }
      if (restoreFocus) {
        const target = previouslyFocusedRef.current;
        if (target && document.contains(target)) {
          target.focus();
        }
      }
    };
  }, [active, containerRef, onEscape, initialFocusRef, restoreFocus, lockScroll]);
}