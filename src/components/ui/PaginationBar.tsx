import { useLayoutEffect, useRef } from 'react';

export const DEFAULT_PAGE_SIZE = 10;

export interface PaginatedResponseMeta {
  page?: number;
  pageSize?: number;
  totalRecords?: number;
  totalPages?: number;
}

export function paginateItems<T>(
  allItems: readonly T[],
  requestedPage: number,
  pageSize: number = DEFAULT_PAGE_SIZE
): {
  items: T[];
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
} {
  const totalRecords = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePage = Math.max(1, Math.min(requestedPage, totalPages));
  const items = allItems.slice((safePage - 1) * pageSize, safePage * pageSize);
  return {
    items,
    page: safePage,
    pageSize,
    totalRecords,
    totalPages,
  };
}

function getVisiblePageNumbers(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

interface PaginationBarProps {
  page: number;
  pageSize?: number;
  totalRecords: number;
  totalPages?: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}

export function PaginationBar({
  page,
  pageSize = DEFAULT_PAGE_SIZE,
  totalRecords,
  totalPages: propTotalPages,
  onPageChange,
  itemLabel = 'records',
}: PaginationBarProps) {
  if (totalRecords <= 0) return null;

  const computedTotalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const totalPages = Math.max(1, propTotalPages ?? computedTotalPages);
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const rangeStart = (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, totalRecords);
  const visiblePages = getVisiblePageNumbers(currentPage, totalPages);
  const paginationRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const nav = paginationRef.current;
    if (!nav) return;
    let sibling = nav.previousElementSibling;
    while (sibling) {
      const table: HTMLTableElement | null = sibling.matches('table')
        ? sibling as HTMLTableElement
        : sibling.querySelector('table');
      if (table) {
        table.querySelectorAll<HTMLElement>('.ls-serial-value[data-serial-index]').forEach((cell) => {
          cell.textContent = String((currentPage - 1) * pageSize + Number(cell.dataset.serialIndex) + 1);
        });
        break;
      }
      sibling = sibling.previousElementSibling;
    }
  });

  return (
    <nav
      ref={paginationRef}
      aria-label="Table pagination"
      data-serial-offset={(currentPage - 1) * pageSize}
      className="px-lg py-md border-t border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-sm text-body-sm"
    >
      <div className="flex flex-wrap items-center gap-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary tabular-nums">
        <span>
          Showing <strong className="text-light-on-surface dark:text-dark-on-surface">{rangeStart}</strong>–
          <strong className="text-light-on-surface dark:text-dark-on-surface">{rangeEnd}</strong> of{' '}
          <strong className="text-light-on-surface dark:text-dark-on-surface">{totalRecords}</strong>{' '}
          {itemLabel}
        </span>
        <span className="hidden sm:inline text-light-border dark:text-dark-border">•</span>
        <span className="font-label text-label-sm">
          Page {currentPage} of {totalPages}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-xs">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated text-label-sm font-label hover:bg-light-elevated dark:hover:bg-dark-card disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            chevron_left
          </span>
          <span>Previous</span>
        </button>

        {visiblePages.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-xs text-light-on-surface-secondary select-none"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-label={`Page ${entry}`}
              aria-current={entry === currentPage ? 'page' : undefined}
              className={`min-w-[30px] h-[30px] px-xs rounded text-label-sm font-label tabular-nums transition-colors ${
                entry === currentPage
                  ? 'bg-[#2563EB] text-white border border-[#2563EB] shadow-sm'
                  : 'border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card hover:bg-light-elevated dark:hover:bg-dark-elevated text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              {entry}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-xs px-sm py-xs rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated text-label-sm font-label hover:bg-light-elevated dark:hover:bg-dark-card disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <span>Next</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            chevron_right
          </span>
        </button>
      </div>
    </nav>
  );
}
