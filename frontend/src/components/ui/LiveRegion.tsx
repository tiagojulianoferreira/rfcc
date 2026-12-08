// src/components/ui/LiveRegion.tsx

/**
 * @file LiveRegion.tsx
 * @description Região global aria-live para anúncios de estado da aplicação.
 *
 * Uso:
 *   <GlobalLiveRegion />
 *   const announce = useAnnounce();
 *   announce('Paciente cadastrada com sucesso.');
 *
 * A região é montada uma vez no App. Os componentes usam o hook para publicar
 * mensagens politeness="polite". Para erros críticos, o próprio Alert usa
 * role="alert" local.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface AnnounceContextValue {
  announce: (message: string) => void;
}

const AnnounceContext = createContext<AnnounceContextValue | undefined>(undefined);

export const GlobalLiveRegion: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [message, setMessage] = useState('');
  const [nonce, setNonce] = useState(0);

  const announce = useCallback((next: string) => {
    if (!next) return;
    setMessage(next);
    setNonce((current) => current + 1);
  }, []);

  // Limpa a mensagem depois de um tempo para permitir reaproveitamento.
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 6000);
    return () => window.clearTimeout(timer);
  }, [message, nonce]);

  return (
    <AnnounceContext.Provider value={{ announce }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        role="status"
        className="sr-only"
        key={nonce}
      >
        {message}
      </div>
    </AnnounceContext.Provider>
  );
};

export function useAnnounce(): AnnounceContextValue['announce'] {
  const context = useContext(AnnounceContext);
  if (!context) {
    // Fallback seguro: se a região global não estiver montada, apenas ignora.
    return () => undefined;
  }
  return context.announce;
}