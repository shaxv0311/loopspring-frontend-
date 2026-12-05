import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  icon,
  accentClass = 'bg-office-light text-office-accent',
  valueClass = '',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: string;
  accentClass?: string;
  valueClass?: string;
}) {
  return (
    <article className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-lg flex items-center justify-between gap-md">
      <div className="flex flex-col gap-xs min-w-0">
        <span className="font-label text-label-md text-light-on-surface-secondary dark:text-dark-on-surface-secondary truncate">
          {label}
        </span>
        <span className={`font-headline text-headline-lg tabular-nums ${valueClass}`}>
          {value}
        </span>
        {subtext && (
          <span className="font-body text-body-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary truncate">
            {subtext}
          </span>
        )}
      </div>
      <div className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${accentClass}`}>
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {icon}
        </span>
      </div>
    </article>
  );
}
