import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card, KpiCard } from '../../../components/ui/Card';
import { paginateItems, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type { AssignmentOverviewRow, ExecutiveAddedShopItem, ShopStatus } from '../../../types/sales';

interface SalesManagerDashboardData {
  kpis: {
    totalActiveShops: number;
    totalShops: number;
    todayVisitsLogged: number;
    todayTotalAssigned: number;
    pendingOrCarriedOver: number;
    executiveAddedPending: number;
    completedDeals: number;
  };
  pipelineByStatus: Array<{ status: ShopStatus; count: number }>;
  executiveProgress: AssignmentOverviewRow[];
  pendingExecutiveShops: ExecutiveAddedShopItem[];
}

export function SalesManagerDashboardPage() {
  const navigate = useNavigate();
  const [execPage, setExecPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'sales-manager'],
    queryFn: () => apiRequest<SalesManagerDashboardData>('/dashboard/sales-manager'),
  });

  return (
    <AppShell breadcrumbs={['Sales Management', 'Sales Dashboard']}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">Sales Manager Dashboard</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
            Field team visit velocity, 10-stage canonical shop pipeline, and executive-added shop
            reviews as of {formatDate(todayIso())}.
          </p>
        </div>
        <div className="flex items-center gap-sm shrink-0">
          <Button
            variant="secondary"
            icon="request_quote"
            onClick={() => navigate('/sales/quotations')}
          >
            New Quotation
          </Button>
          <Button
            variant="sales"
            icon="assignment_add"
            onClick={() => navigate('/sales/assignments')}
          >
            Assign Daily Shops
          </Button>
        </div>
      </div>

      {isLoading && <LoadingSkeleton rows={6} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
            <KpiCard
              label="Total Active Shops"
              value={data.kpis.totalActiveShops}
              subtext={`${data.kpis.totalShops} total incl. archived`}
              icon="storefront"
              accentClass="bg-sales-light text-sales-text"
            />
            <KpiCard
              label="Today's Visits Logged"
              value={`${data.kpis.todayVisitsLogged} / ${data.kpis.todayTotalAssigned}`}
              subtext={`${data.kpis.pendingOrCarriedOver} pending / carried over`}
              icon="fact_check"
              accentClass="bg-success-light text-success-text"
              valueClass="text-success-text"
            />
            <KpiCard
              label="Executive-Added Queue"
              value={data.kpis.executiveAddedPending}
              subtext="Awaiting manager review"
              icon="add_business"
              accentClass="bg-warning-light text-warning-text"
              valueClass="text-warning-text"
            />
            <KpiCard
              label="Completed Deals"
              value={data.kpis.completedDeals}
              subtext="Archived in Sales History"
              icon="payments"
              accentClass="bg-sales-light text-sales-text"
            />
          </section>

          {/* Exact 10 Canonical Shop Statuses Pipeline */}
          <Card className="p-xl flex flex-col gap-lg">
            <div className="flex items-center justify-between gap-md">
              <div>
                <h2 className="font-headline text-headline-md">Shop Pipeline by Status</h2>
                <p className="text-body-sm text-light-on-surface-secondary">
                  Distribution across all 10 standardized canonical shop statuses.
                </p>
              </div>
              <span className="text-label-md text-sales-text tabular-nums">
                {data.kpis.totalShops} Total Shops
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-md">
              {data.pipelineByStatus.map((item) => (
                <div
                  key={item.status}
                  className="p-md rounded border border-light-border dark:border-dark-border bg-light-elevated dark:bg-dark-elevated flex flex-col gap-xs"
                >
                  <span className="text-label-sm text-light-on-surface-secondary">
                    {item.status}
                  </span>
                  <span className="font-headline text-headline-md tabular-nums">{item.count}</span>
                </div>
              ))}
            </div>
          </Card>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl">
            <Card className="lg:col-span-7 overflow-hidden">
              <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between">
                <h2 className="font-headline text-headline-md">Sales Executive Daily Progress</h2>
                <span className="text-body-sm text-light-on-surface-secondary tabular-nums">
                  {formatDate(todayIso())}
                </span>
              </div>
              <div className="overflow-x-auto">
                <SerialNumberTable className="w-full text-left border-collapse">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border dark:border-dark-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Executive</th>
                      <th className="px-lg py-md text-label-md">Assigned</th>
                      <th className="px-lg py-md text-label-md">Visited</th>
                      <th className="px-lg py-md text-label-md">Carried Over</th>
                      <th className="px-lg py-md text-label-md">Territory</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border dark:divide-dark-border">
                    {paginateItems(data.executiveProgress, execPage).items.map((row) => (
                      <tr key={row.executiveId} className="hover:bg-light-elevated/60">
                        <td className="px-lg py-md font-medium">{row.executiveName}</td>
                        <td className="px-lg py-md tabular-nums">{row.totalAssigned}</td>
                        <td className="px-lg py-md text-success-text font-medium tabular-nums">
                          {row.visitedShops}
                        </td>
                        <td className="px-lg py-md text-warning-text tabular-nums">
                          {row.carriedOverShops}
                        </td>
                        <td className="px-lg py-md text-light-on-surface-secondary">
                          {row.territory || '—'}
                        </td>
                      </tr>
                    ))}
                    {data.executiveProgress.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                          No sales executive progress records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
              </div>
              <PaginationBar
                page={execPage}
                totalRecords={data.executiveProgress.length}
                onPageChange={setExecPage}
                itemLabel="executives"
              />
            </Card>

            <Card className="lg:col-span-5 p-xl flex flex-col gap-md">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md">Executive-Added Shops</h2>
                <Badge variant="warning">{data.kpis.executiveAddedPending} Pending</Badge>
              </div>
              <div className="flex flex-col divide-y divide-light-border dark:divide-dark-border">
                {data.pendingExecutiveShops.map((item) => (
                  <div key={item.id} className="py-md flex items-center justify-between gap-md">
                    <div className="flex flex-col">
                      <span className="font-medium">{item.shopName}</span>
                      <span className="text-body-sm text-light-on-surface-secondary">
                        Added by {item.addedByName} • {formatDate(item.addedDate)}
                      </span>
                    </div>
                    <Button
                      variant="sales"
                      className="px-md py-xs text-label-sm"
                      onClick={() => navigate('/sales/executive-shops')}
                    >
                      Review
                    </Button>
                  </div>
                ))}
                {data.pendingExecutiveShops.length === 0 && (
                  <p className="py-lg text-body-sm text-light-on-surface-secondary">
                    No pending executive-added shops.
                  </p>
                )}
              </div>
            </Card>
          </section>
        </>
      )}
    </AppShell>
  );
}
