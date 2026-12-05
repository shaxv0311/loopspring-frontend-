import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR, formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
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
  const qc = useQueryClient();
  const [tab, setTab] = useState<HistoryCategoryTab>('HISTORY');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [tab, search]);
  const [restoreTarget, setRestoreTarget] = useState<ProjectSummary | null>(null);
  const [dates, setDates] = useState({ startDate: todayIso(), estimatedEndDate: todayIso() });
  const [extraAmountInput, setExtraAmountInput] = useState('');
  const [extraAmountNote, setExtraAmountNote] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['projects', tab, search, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        status: tab,
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      return apiRequest<{
        items: ProjectSummary[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/projects?${qs.toString()}`);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: () => {
      if (!restoreTarget) throw new Error('No project selected');
      const extraVal = extraAmountInput.trim() === '' ? 0 : Number(extraAmountInput);
      return apiRequest(`/projects/${restoreTarget.id}/restore`, {
        method: 'POST',
        body: JSON.stringify({
          startDate: dates.startDate,
          estimatedEndDate: dates.estimatedEndDate,
          ...(extraVal > 0 ? { extraAmount: extraVal } : {}),
          ...(extraAmountNote.trim() ? { extraAmountNote: extraAmountNote.trim() } : {}),
        }),
      });
    },
    onSuccess: () => {
      setRestoreTarget(null);
      setExtraAmountInput('');
      setExtraAmountNote('');
      setRestoreError(null);
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleRestore = (e: FormEvent) => {
    e.preventDefault();
    const extraVal = extraAmountInput.trim() === '' ? 0 : Number(extraAmountInput);
    if (Number.isNaN(extraVal) || extraVal < 0) {
      setRestoreError('Extra Amount must be 0 or greater');
      return;
    }
    if (dates.estimatedEndDate < dates.startDate) {
      setRestoreError('Estimated End Date cannot precede Start Date');
      return;
    }
    setRestoreError(null);
    restoreMutation.mutate();
  };

  const items = data?.items ?? [];

  const extraPreview = Math.max(0, Number(extraAmountInput || 0) || 0);
  const currentProjectAmt = restoreTarget?.projectAmount ?? 0;
  const currentPaidAmt = restoreTarget?.paidAmount ?? 0;
  const previewTotalAmt = currentProjectAmt + extraPreview;
  const previewUnpaidAmt = Math.max(0, previewTotalAmt - currentPaidAmt);

  return (
    <AppShell breadcrumbs={['Project Management', 'Project History']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <div className="flex items-center gap-sm">
            <h1 className="font-headline text-headline-lg">Project History</h1>
            <Badge variant="project">{data?.totalRecords ?? items.length} Projects</Badge>
          </div>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Archived Completed, Completed but Unpaid, and Cancelled projects. Payments can still be
            managed or projects restored back to On Development.
          </p>
        </div>
        <div className="relative flex items-center w-full sm:w-80">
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
            <table className="w-full text-left border-collapse ls-table">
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
                          <Button
                            variant="secondary"
                            className="px-md py-xs text-label-sm border-project-accent text-project-accent"
                            onClick={() => {
                              setRestoreTarget(p);
                              setDates({ startDate: todayIso(), estimatedEndDate: todayIso() });
                              setExtraAmountInput('');
                              setExtraAmountNote('');
                              setRestoreError(null);
                            }}
                          >
                            Move to Development
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

      <Modal
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        title="Restore Project to On Development"
        maxWidth="max-w-md"
      >
        {restoreTarget && (
          <form className="flex flex-col gap-md" onSubmit={handleRestore} noValidate>
            <p className="text-body-sm text-light-on-surface-secondary">
              All existing tasks, task states, assigned developers, and payment records for{' '}
              <strong>{restoreTarget.name}</strong> will be preserved.
            </p>
            <div className="grid grid-cols-2 gap-md">
              <InputField
                label="Start Date"
                type="date"
                value={dates.startDate}
                onChange={(e) => setDates({ ...dates, startDate: e.target.value })}
                required
              />
              <InputField
                label="Est. End Date"
                type="date"
                value={dates.estimatedEndDate}
                onChange={(e) => setDates({ ...dates, estimatedEndDate: e.target.value })}
                required
              />
            </div>
            <InputField
              label="Extra Amount (Optional, INR)"
              name="extraAmount"
              type="number"
              min="0"
              step="0.01"
              value={extraAmountInput}
              onChange={(e) => setExtraAmountInput(e.target.value)}
              placeholder="0.00"
              hint="Added to existing Project Amount if additional scope is billed."
            />
            <InputField
              label="Extra Amount Note (Optional)"
              name="extraAmountNote"
              value={extraAmountNote}
              onChange={(e) => setExtraAmountNote(e.target.value)}
              placeholder="Reason for extra charges"
            />
            <div className="p-md rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated text-body-sm flex flex-col gap-xs tabular-nums">
              <div className="flex justify-between">
                <span>Existing Project Amount:</span>
                <span>{formatCurrencyINR(currentProjectAmt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Updated Total Amount:</span>
                <strong>{formatCurrencyINR(previewTotalAmt)}</strong>
              </div>
              <div className="flex justify-between text-success-text">
                <span>Preserved Paid Amount:</span>
                <span>{formatCurrencyINR(currentPaidAmt)}</span>
              </div>
              <div className="flex justify-between text-danger-text">
                <span>Updated Unpaid Amount:</span>
                <strong>{formatCurrencyINR(previewUnpaidAmt)}</strong>
              </div>
            </div>
            {restoreError && <ErrorBanner message={restoreError} />}
            {restoreMutation.error && <ErrorBanner message={restoreMutation.error.message} />}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setRestoreTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="project" loading={restoreMutation.isPending}>
                Restore Project
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
