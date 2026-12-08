import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatCurrencyINR, formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type { ProjectPaymentStatus, ProjectSummary } from '../../../types/projects';

type HistoryCategoryTab = 'HISTORY' | 'Completed' | 'Completed but Unpaid' | 'Cancelled';

function getPaymentStatusVariant(status: ProjectPaymentStatus): 'success' | 'warning' | 'danger' {
  if (status === 'Fully Paid') return 'success';
  if (status === 'Partially Paid') return 'warning';
  return 'danger';
}

export function ProjectHistoryPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<HistoryCategoryTab>(() => {
    try { return (JSON.parse(sessionStorage.getItem('loopspring:project-history') ?? '{}').tab as HistoryCategoryTab) || 'HISTORY'; } catch { return 'HISTORY'; }
  });
  const [search, setSearch] = useState(() => {
    try { return String(JSON.parse(sessionStorage.getItem('loopspring:project-history') ?? '{}').search ?? ''); } catch { return ''; }
  });
  const [year, setYear] = useState(() => {
    try { return String(JSON.parse(sessionStorage.getItem('loopspring:project-history') ?? '{}').year ?? new Date().getFullYear()); } catch { return String(new Date().getFullYear()); }
  });
  const [page, setPage] = useState(() => {
    try { return Math.max(1, Number(JSON.parse(sessionStorage.getItem('loopspring:project-history') ?? '{}').page ?? 1)); } catch { return 1; }
  });

  useEffect(() => {
    sessionStorage.setItem('loopspring:project-history', JSON.stringify({ tab, search, page, year }));
  }, [tab, search, page, year]);

  useEffect(() => {
    setPage(1);
  }, [tab, search, year]);
  const availableYears = useAvailableYears('projectHistory');
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['projects', tab, search, year, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        status: tab,
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (year !== 'ALL') qs.set('year', year);
      return apiRequest<{
        items: ProjectSummary[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/projects?${qs.toString()}`);
    },
  });

  const items = data?.items ?? [];

  return (
    <AppShell breadcrumbs={['Project Management', 'Project History']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <div className="flex items-center gap-sm">
            <h1 className="font-headline text-headline-lg">Project History</h1>
            <Badge variant="project">{data?.totalRecords ?? items.length} Projects</Badge>
          </div>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Archived Completed, Completed but Unpaid, and Cancelled projects. Historical project details and payments remain available.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-sm w-full sm:w-auto">
          <div className="w-full sm:w-80 relative flex items-center">
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary absolute left-md pointer-events-none">
            search
          </span>
          <input
            type="search"
            placeholder="Search project, client, or developer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated pl-2xl pr-md py-sm text-body-md"
          />
          </div>
          <div className="w-36">
            <ResponsiveSelect
              ariaLabel="Filter project history year"
              value={year}
              onChange={setYear}
              options={[
                { value: 'ALL', label: 'All Years' },
                ...availableYears.map((recordYear) => ({ value: String(recordYear), label: String(recordYear) })),
              ]}
            />
          </div>
        </div>
      </div>

      <div className="border-b border-light-border flex items-center gap-lg overflow-x-auto">
        {(
          [
            ['HISTORY', 'All'],
            ['Completed', 'Completed'],
            ['Completed but Unpaid', 'Completed but Unpaid'],
            ['Cancelled', 'Cancelled'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`pb-md font-label text-label-lg whitespace-nowrap ${
              tab === k
                ? 'text-project-accent border-b-2 border-project-accent'
                : 'text-light-on-surface-secondary hover:text-light-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon="history"
          title="No Historical Projects"
          description="No archived projects match the selected category or search query."
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse ls-table">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Project / Client</th>
                  <th className="px-lg py-md text-label-md">Project Status</th>
                  <th className="px-lg py-md text-label-md">Payment Status</th>
                  <th className="px-lg py-md text-label-md text-right">Total Amount</th>
                  <th className="px-lg py-md text-label-md text-right">Paid Amount</th>
                  <th className="px-lg py-md text-label-md text-right">Unpaid Amount</th>
                  <th className="px-lg py-md text-label-md">Dates</th>
                  <th className="px-lg py-md text-label-md">Tasks</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {items.map((p) => {
                  const payStatus = p.paymentStatus ?? 'Unpaid';
                  return (
                    <tr key={p.id} className="hover:bg-light-elevated/60">
                      <td className="px-lg py-md">
                        <div className="flex flex-col">
                          <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                            {p.name}
                          </span>
                          <span className="text-body-sm text-light-on-surface-secondary">
                            {p.clientName}
                          </span>
                        </div>
                      </td>
                      <td className="px-lg py-md">
                        <Badge variant={p.status === 'Completed' ? 'success' : 'danger'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-lg py-md">
                        <Badge variant={getPaymentStatusVariant(payStatus)}>{payStatus}</Badge>
                      </td>
                      <td className="px-lg py-md text-right font-medium tabular-nums whitespace-nowrap">
                        {formatCurrencyINR(p.projectAmount ?? 0)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-success-text whitespace-nowrap">
                        {formatCurrencyINR(p.paidAmount ?? 0)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-danger-text whitespace-nowrap">
                        {formatCurrencyINR(p.unpaidAmount ?? 0)}
                      </td>
                      <td className="px-lg py-md text-body-sm tabular-nums whitespace-nowrap">
                        <div>
                          {formatDate(p.startDate)} – {formatDate(p.estimatedEndDate)}
                        </div>
                        <div className="text-light-on-surface-secondary">
                          Archived: {formatDate(p.completedAt ?? p.cancelledAt)}
                        </div>
                      </td>
                      <td className="px-lg py-md text-body-sm tabular-nums whitespace-nowrap">
                        {p.taskStats.completed}/{p.taskStats.total} ({p.taskStats.progress}%)
                      </td>
                      <td className="px-lg py-md text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-sm justify-end">
                          <Button
                            variant="secondary"
                            className="px-md py-xs text-label-sm"
                            onClick={() => navigate(`/projects/${p.id}`)}
                          >
                            View
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data?.page ?? page}
            pageSize={data?.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data?.totalRecords ?? items.length}
            totalPages={data?.totalPages}
            onPageChange={setPage}
            itemLabel="projects"
          />
        </Card>
      )}

    </AppShell>
  );
}
