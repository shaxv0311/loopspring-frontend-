import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'sales' | 'project' | 'ghost';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-light-primary hover:bg-light-primary-hover dark:bg-dark-primary dark:hover:bg-dark-primary-hover text-light-on-primary dark:text-dark-on-primary',
  sales: 'bg-sales-text hover:opacity-90 text-light-on-primary',
  project: 'bg-project-accent hover:opacity-90 text-light-on-primary',
  secondary:
    'bg-light-card dark:bg-dark-card hover:bg-light-elevated dark:hover:bg-dark-elevated text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border',
  destructive: 'bg-danger hover:opacity-90 text-light-on-primary',
  ghost:
    'bg-transparent hover:bg-light-elevated dark:hover:bg-dark-elevated text-light-on-surface-secondary dark:text-dark-on-surface-secondary hover:text-light-on-surface dark:hover:text-dark-on-surface',
};

export function Button({
  variant = 'primary',
  icon,
  loading = false,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: string;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-sm px-lg py-sm rounded font-label text-label-lg whitespace-nowrap transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading ? (
        <span className="material-symbols-outlined text-[18px] animate-spin" aria-hidden="true">
          progress_activity
        </span>
      ) : icon ? (
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}
