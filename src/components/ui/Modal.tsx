import { useEffect, type ReactNode } from 'react';

export function Modal({
  open,
  onClose,
  title,
  maxWidth = 'max-w-lg',
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-lg"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg w-full ${maxWidth} shadow-lg overflow-hidden`}
      >
        <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between gap-md">
          <h2 className="font-headline text-headline-md">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-light-on-surface-secondary hover:text-light-on-surface p-xs rounded"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="p-xl max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-xl py-lg border-t border-light-border dark:border-dark-border flex items-center justify-end gap-sm">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/40 flex justify-end"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-light-card dark:bg-dark-card border-l border-light-border dark:border-dark-border w-full max-w-md min-h-screen p-xl flex flex-col justify-between shadow-xl overflow-y-auto">
        <div className="flex flex-col gap-lg">
          <div className="flex items-center justify-between pb-md border-b border-light-border dark:border-dark-border">
            <h2 className="font-headline text-headline-md">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="text-light-on-surface-secondary hover:text-light-on-surface"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          {children}
        </div>
        {footer && (
          <div className="pt-md border-t border-light-border dark:border-dark-border flex items-center justify-end gap-sm">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
