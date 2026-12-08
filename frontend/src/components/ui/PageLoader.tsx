// src/components/ui/PageLoader.tsx

import React from 'react';
import { Loader2 } from 'lucide-react';

interface PageLoaderProps {
  message?: string;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  message = 'Carregando...'
}) => {
  const safeMessage = typeof message === 'string' ? message : 'Carregando...';

  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] gap-4 bg-brand-bg-page">
      <Loader2 className="w-10 h-10 text-brand-text-accent animate-spin" aria-hidden="true" />
      <p className="text-sm text-brand-text-secondary font-medium" role="status" aria-live="polite">
        {safeMessage}
      </p>
    </div>
  );
};

export default PageLoader;