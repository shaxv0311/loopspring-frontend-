import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge, getShopStatusBadgeVariant } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card, KpiCard } from '../../../components/ui/Card';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { LogVisitModal } from '../../sales/components/LogVisitModal';
import { SubmitNewShopModal } from '../../sales/components/SubmitNewShopModal';
import type { DailyAssignmentItem, ExecutiveAddedShopItem, ShopStatus } from '../../../types/sales';

interface SalesExecDashboardData {
  kpis: {
    todayAssigned: number;
    carriedOver: number;
    pending: number;
    visited: number;
    submittedShopsCount: number;
  };
  todayQueue: DailyAssignmentItem[];
  mySubmittedShops: ExecutiveAddedShopItem[];
}

export function SalesExecutiveDashboardPage() {
  const qc = useQueryClient();
  const [visitTarget, setVisitTarget] = useState<DailyAssignmentItem | null>(null);
  const [submitShopOpen, setSubmitShopOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'sales-executive'],
    queryFn: () => apiRequest<SalesExecDashboardData>('/dashboard/sales-executive'),
  });

  const visitMutation = useMutation({
    mutationFn: (payload: {
      assignmentId: string;
      status: ShopStatus;
      remark: string;
      followUpDate: string | null;
    }) =>
      apiRequest(`/sales/assignments/${payload.assignmentId}/visit`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: payload.status,
          remark: payload.remark,
          followUpRequired: Boolean(payload.followUpDate),
          followUpDate: payload.followUpDate,
        }),
      }),
    onSuccess: () => {
      setVisitTarget(null);
      void qc.invalidateQueries({ queryKey: ['dashboard', 'sales-executive'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'my-assignments'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'my-visits'] });
    },
  });

  return (
    <AppShell breadcrumbs={['Sales Field', 'Dashboard']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">Sales Executive Dashboard</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Your assigned shops, carried-over visits, and field shop submissions.
          </p>
        </div>
        <Button variant="sales" icon="add_business" onClick={() => setSubmitShopOpen(true)}>
          Submit New Shop
        </Button>
      </div>

      {isLoading && <LoadingSkeleton rows={5} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
            <KpiCard
              label="Today's Assigned Shops"
              value={data.kpis.todayAssigned}
              icon="assignment"
              accentClass="bg-sales-light text-sales-text"
            />
            <KpiCard
              label="Carried Over Shops"
              value={data.kpis.carriedOver}
              icon="schedule_send"
              accentClass="bg-warning-light text-warning-text"
              valueClass="text-warning-text"
            />
            <KpiCard
              label="Pending Shops"
              value={data.kpis.pending}
              icon="pending_actions"
              accentClass="bg-info-light text-info-text"
              valueClass="text-info-text"
            />
            <KpiCard
              label="Visited Shops"
              value={data.kpis.visited}
              icon="fact_check"
              accentClass="bg-success-light text-success-text"
              valueClass="text-success-text"
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl">
            <Card className="lg:col-span-7 overflow-hidden">
              <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between">
                <h2 className="font-headline text-headline-md">Today&apos;s Assigned Queue</h2>
                <span className="text-body-sm text-light-on-surface-secondary">
                  Status + Remark required
                </span>
              </div>
              <div className="divide-y divide-light-border dark:divide-dark-border">
                {data.todayQueue.map((item) => (
                  <div
                    key={item.id}
                    className="p-lg flex flex-wrap items-center justify-between gap-md"
                  >
                    <div className="flex flex-col gap-xs">
                      <div className="flex items-center gap-sm">
                        <span className="font-medium text-body-md">{item.shopName}</span>
                        <Badge
                          variant={
                            item.status === 'Visited'
                              ? 'success'
                              : item.status === 'Carried Over'
                                ? 'warning'
                                : 'info'
                          }
                        >
                          {item.status}
                        </Badge>
                      </div>
                      <span className="text-body-sm text-light-on-surface-secondary">
                        {item.projectName} • {item.spokenTo} ({item.contactNumber})
                      </span>
                      {item.visitRemark && (
                        <span className="text-body-sm text-light-on-surface-secondary">
                          Remark: {item.visitRemark}
                        </span>
                      )}
                    </div>
                    {item.status !== 'Visited' ? (
                      <Button
                        variant="sales"
                        className="px-md py-xs text-label-sm"
                        onClick={() => setVisitTarget(item)}
                      >
                        Log Visit
                      </Button>
                    ) : (
                      <Badge variant={getShopStatusBadgeVariant(item.statusUpdatedTo ?? '')}>
                        {item.statusUpdatedTo}
                      </Badge>
                    )}
                  </div>
                ))}
                {data.todayQueue.length === 0 && (
                  <p className="p-xl text-body-sm text-light-on-surface-secondary">
                    No shops assigned for today.
                  </p>
                )}
              </div>
            </Card>

            <Card className="lg:col-span-5 overflow-hidden">
              <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between">
                <h2 className="font-headline text-headline-md">My Submitted Shops</h2>
                <Badge variant="sales">{data.kpis.submittedShopsCount} Total</Badge>
              </div>
              <div className="divide-y divide-light-border dark:divide-dark-border">
                {data.mySubmittedShops.map((sub) => (
                  <div key={sub.id} className="p-lg flex items-center justify-between gap-md">
                    <div className="flex flex-col gap-xs">
                      <span className="font-medium text-body-md">{sub.shopName}</span>
                      <span className="text-body-sm text-light-on-surface-secondary">
                        {sub.projectName} • {formatDate(sub.addedDate)}
                      </span>
                    </div>
                    <Badge
                      variant={
                        sub.reviewStatus === 'Pending'
                          ? 'warning'
                          : sub.reviewStatus === 'Completed'
                            ? 'success'
                            : 'info'
                      }
                    >
                      {sub.reviewStatus}
                    </Badge>
                  </div>
                ))}
                {data.mySubmittedShops.length === 0 && (
                  <p className="p-xl text-body-sm text-light-on-surface-secondary">
                    You have not submitted any new shops yet.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </>
      )}

      <LogVisitModal
        assignment={visitTarget}
        loading={visitMutation.isPending}
        error={visitMutation.error?.message}
        onClose={() => setVisitTarget(null)}
        onSubmit={(payload) => {
          if (visitTarget) {
            visitMutation.mutate({ assignmentId: visitTarget.id, ...payload });
          }
        }}
      />

      <SubmitNewShopModal
        open={submitShopOpen}
        onClose={() => setSubmitShopOpen(false)}
        onSubmitted={() => {
          setSubmitShopOpen(false);
          void qc.invalidateQueries({ queryKey: ['dashboard', 'sales-executive'] });
        }}
      />
    </AppShell>
  );
}
