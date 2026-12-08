// src/components/ui/Input.tsx

import React, { forwardRef } from 'react';
import { X } from 'lucide-react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  icon,
  clearable = false,
  onClear,
  className = '',
  value,
  onChange,
  ...props
}, ref) => {
  const hasValue = value !== undefined && value !== null && String(value).length > 0;

  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-bold text-brand-text-primary uppercase tracking-wider mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-text-secondary" aria-hidden="true">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          value={value}
          onChange={onChange}
          className={`
            w-full px-4 py-2.5 rounded-xl border text-sm bg-brand-bg-card text-brand-text-primary
            focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/30 focus:border-brand-accent-strong
            transition-all duration-200
            ${icon ? 'pl-10' : ''}
            ${clearable && hasValue ? 'pr-10' : ''}
            ${error ? 'border-red-400 bg-red-50/30' : 'border-brand-border hover:border-brand-accent-border'}
            ${props.disabled ? 'bg-brand-primary-light text-brand-text-secondary cursor-not-allowed' : ''}
            ${className}
          `}
          {...props}
        />
        {clearable && hasValue && !props.disabled && (
          <button
            type="button"
            onClick={onClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-text-secondary hover:text-brand-text-primary transition-colors cursor-pointer"
            aria-label="Limpar campo"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {error && (
        <p className="mt-1 text-xs text-red-600 font-medium">{error}</p>
      )}
    </div>
  );
});

Input.displayName = 'Input';

export default Input;