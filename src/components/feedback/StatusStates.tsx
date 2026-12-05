import type { ReactNode } from 'react';

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-xl flex flex-col gap-md animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-5 rounded bg-light-elevated dark:bg-dark-elevated w-full" />
      ))}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-danger/30 bg-danger-light px-lg py-md flex items-center justify-between gap-md"
    >
      <div className="flex items-center gap-sm text-danger-text">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          error
        </span>
        <span className="font-body text-body-md">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-label text-label-md text-danger-text underline shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-2xl text-center flex flex-col items-center gap-md">
      <div className="w-12 h-12 rounded-full bg-light-elevated dark:bg-dark-elevated text-light-on-surface-secondary flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="flex flex-col gap-xs max-w-md">
        <h3 className="font-headline text-headline-sm">{title}</h3>
        <p className="font-body text-body-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}
