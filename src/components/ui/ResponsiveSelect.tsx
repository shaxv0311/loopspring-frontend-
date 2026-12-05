import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface ResponsiveSelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface ResponsiveSelectProps<T extends string = string> {
  value: T;
  options: ReadonlyArray<ResponsiveSelectOption<T> | T>;
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  ariaLabel?: string;
  id?: string;
  className?: string;
  triggerClassName?: string;
  menuMinWidth?: number;
  size?: 'sm' | 'md';
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

export function ResponsiveSelect<T extends string = string>({
  value,
  options,
  onChange,
  placeholder = 'Select...',
  disabled = false,
  loading = false,
  ariaLabel,
  id,
  className = '',
  triggerClassName = '',
  menuMinWidth = 176,
  size = 'md',
}: ResponsiveSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<MenuCoords>({
    top: 0,
    left: 8,
    width: menuMinWidth,
    maxHeight: 240,
    openUpward: false,
  });

  const normalizedOptions = useMemo<ResponsiveSelectOption<T>[]>(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : (opt as ResponsiveSelectOption<T>)
      ),
    [options]
  );

  const selectedOption = normalizedOptions.find((o) => o.value === value);
  const displayLabel = selectedOption?.label ?? (value ? value : placeholder);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportH = window.innerHeight || 768;
    const viewportW = window.innerWidth || 1024;
    const gutter = 8;

    const spaceBelow = Math.max(0, viewportH - rect.bottom - gutter);
    const spaceAbove = Math.max(0, rect.top - gutter);
    const estimatedHeight = Math.min(264, normalizedOptions.length * 36 + 12);

    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const availableHeight = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(120, Math.min(264, availableHeight || 240));

    const maxAllowedWidth = Math.max(140, viewportW - gutter * 2);
    const width = Math.min(Math.max(rect.width, menuMinWidth), maxAllowedWidth);
    const clampedLeft = Math.max(gutter, Math.min(rect.left, viewportW - width - gutter));

    if (openUpward) {
      setCoords({
        bottom: Math.max(gutter, viewportH - rect.top + 4),
        left: clampedLeft,
        width,
        maxHeight,
        openUpward: true,
      });
    } else {
      setCoords({
        top: Math.max(gutter, rect.bottom + 4),
        left: clampedLeft,
        width,
        maxHeight,
        openUpward: false,
      });
    }
  }, [menuMinWidth, normalizedOptions.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();

    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const isDisabled = disabled || loading;

  const sizeClass =
    size === 'sm'
      ? 'px-sm py-xs text-label-sm min-h-[30px]'
      : 'px-md py-sm text-body-md min-h-[38px]';

  const portalContent =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel ?? placeholder}
            data-direction={coords.openUpward ? 'up' : 'down'}
            style={{
              position: 'fixed',
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
            }}
            className="z-[80] overflow-y-auto rounded-lg border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card shadow-xl p-1"
          >
            {normalizedOptions.length === 0 ? (
              <div className="px-md py-sm text-body-sm text-light-on-surface-secondary">
                No options
              </div>
            ) : (
              normalizedOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => {
                      if (opt.disabled) return;
                      setOpen(false);
                      if (opt.value !== value) {
                        onChange(opt.value);
                      }
                    }}
                    className={`w-full text-left px-sm py-xs rounded flex items-center justify-between gap-sm text-[12px] sm:text-body-sm transition-colors ${
                      opt.disabled
                        ? 'opacity-50 cursor-not-allowed text-light-on-surface-secondary'
                        : isSelected
                          ? 'bg-light-primary/10 text-light-primary dark:text-dark-primary font-semibold'
                          : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-elevated dark:hover:bg-dark-elevated'
                    }`}
                  >
                    <span className="whitespace-normal break-words">{opt.label}</span>
                    {isSelected && (
                      <span
                        className="material-symbols-outlined text-[16px] shrink-0"
                        aria-hidden="true"
                      >
                        check
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className={`relative inline-flex w-full max-w-full ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel ?? placeholder}
        disabled={isDisabled}
        title={displayLabel}
        onClick={() => {
          if (!isDisabled) setOpen((prev) => !prev);
        }}
        className={`w-full inline-flex items-center justify-between gap-xs rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated text-left text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:border-light-primary focus:ring-light-primary/20 disabled:opacity-60 disabled:cursor-not-allowed ${sizeClass} ${triggerClassName}`}
      >
        <span className="truncate flex-1">{displayLabel}</span>
        <span
          className={`material-symbols-outlined shrink-0 ${
            size === 'sm' ? 'text-[16px]' : 'text-[18px]'
          } ${loading ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          {loading ? 'progress_activity' : open ? 'expand_less' : 'expand_more'}
        </span>
      </button>
      {portalContent}
    </div>
  );
}
