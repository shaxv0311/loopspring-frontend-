import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge, getShopStatusBadgeVariant } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { SALES_HISTORY_OUTCOME_STATUSES, type ShopItem } from '../../../types/sales';

export function SalesHistoryPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [archivedDate, setArchivedDate] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, status, archivedDate]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'history', search, status, archivedDate, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (status !== 'ALL') qs.set('status', status);
      if (archivedDate) qs.set('archivedDate', archivedDate);
      return apiRequest<{
        items: ShopItem[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/sales/history?${qs.toString()}`);
    },
  });

  const reopenMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/sales/shops/${id}/reopen`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  return (
    <AppShell breadcrumbs={['Sales Management', 'Sales History']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Sales History</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Permanent archive of completed and lost shop profiles. Records are never deleted and can
          be reopened.
        </p>
      </div>

      <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
        <input
          type="search"
          placeholder="Search historical shops or remarks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-80 rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated px-md py-sm text-body-md"
        />
        <div className="flex items-center gap-sm">
          <input
            type="date"
            value={archivedDate}
            onChange={(e) => setArchivedDate(e.target.value)}
            className="rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-md py-sm text-body-md"
          />
          <div className="w-40">
            <ResponsiveSelect
              ariaLabel="Filter historical outcome"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'ALL', label: 'All Outcomes' },
                ...SALES_HISTORY_OUTCOME_STATUSES.map((st) => ({ value: st, label: st })),
              ]}
            />
          </div>
        </div>
      </Card>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Shop / Company Name</th>
                  <th className="px-lg py-md text-label-md">Project</th>
                  <th className="px-lg py-md text-label-md">Outcome</th>
                  <th className="px-lg py-md text-label-md">Final Remarks</th>
                  <th className="px-lg py-md text-label-md">Archived Date</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {data.items.map((shop) => (
                  <tr key={shop.id}>
                    <td className="px-lg py-md font-medium">{shop.shopName}</td>
                    <td className="px-lg py-md">{shop.projectName}</td>
                    <td className="px-lg py-md">
                      <Badge variant={getShopStatusBadgeVariant(shop.status)}>{shop.status}</Badge>
                    </td>
                    <td className="px-lg py-md text-body-sm text-light-on-surface-secondary">
                      {shop.clientRemark || '—'}
                    </td>
                    <td className="px-lg py-md tabular-nums text-light-on-surface-secondary">
                      {formatDate(shop.archivedAt ?? shop.updatedAt)}
                    </td>
                    <td className="px-lg py-md text-right">
                      <button
                        type="button"
                        onClick={() => reopenMutation.mutate(shop.id)}
                        className="text-sales-text hover:underline font-label text-label-md"
                      >
                        Reopen
                      </button>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No historical shops match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="archived shops"
          />
        </Card>
      )}
    </AppShell>
  );
}
