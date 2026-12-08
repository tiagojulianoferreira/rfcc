// src/components/ui/PageHeader.tsx

import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  eyebrow,
  actions,
}) => (
  <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-6">
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-text-accent mb-1">
          {eyebrow}
        </p>
      )}
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-brand-primary">
        {title}
      </h1>
      {description && (
        <p className="text-sm text-brand-text-secondary mt-2 max-w-2xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
  </header>
);