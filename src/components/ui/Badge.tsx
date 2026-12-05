import type { ReactNode } from 'react';

export type BadgeVariant =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'office'
  | 'sales'
  | 'project'
  | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-success-light text-success-text',
  warning: 'bg-warning-light text-warning-text',
  danger: 'bg-danger-light text-danger-text',
  info: 'bg-info-light text-info-text',
  office: 'bg-office-light text-office-accent',
  sales: 'bg-sales-light text-sales-text',
  project: 'bg-project-light text-project-accent',
  neutral: 'bg-light-elevated dark:bg-dark-elevated text-light-on-surface-secondary dark:text-dark-on-surface-secondary',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  office: 'bg-office-accent',
  sales: 'bg-sales-accent',
  project: 'bg-project-accent',
  neutral: 'bg-light-on-surface-secondary',
};

export function Badge({
  children,
  variant = 'neutral',
  dot = false,
  className = '',
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-label text-label-sm whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOT_CLASSES[variant]}`} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}

export function getShopStatusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'On Development':
      return 'project';
    case 'Completed':
      return 'success';
    case 'Open':
      return 'sales';
    case 'Discussed':
      return 'info';
    case 'In Future':
      return 'warning';
    case 'Lost':
    case 'Closed':
      return 'danger';
    default:
      return 'neutral';
  }
}
