import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge, getShopStatusBadgeVariant } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { LogVisitModal } from '../components/LogVisitModal';
import { SubmitNewShopModal } from '../components/SubmitNewShopModal';
import type {
  DailyAssignmentItem,
  ExecutiveAddedShopItem,
  ShopStatus,
} from '../../../types/sales';

export function ExecutiveAssignmentsPage({ carriedOnly = false }: { carriedOnly?: boolean }) {
  const qc = useQueryClient();
  const [visitTarget, setVisitTarget] = useState<DailyAssignmentItem | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'my-assignments'],
    queryFn: () =>
      apiRequest<{ items: DailyAssignmentItem[] }>(`/sales/my-assignments?date=${todayIso()}`),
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
      void qc.invalidateQueries({ queryKey: ['sales', 'my-assignments'] });
      void qc.invalidateQueries({ queryKey: ['dashboard', 'sales-executive'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'my-visits'] });
    },
  });

  const items = (data?.items ?? []).filter((i) =>
    carriedOnly ? i.status === 'Carried Over' || i.isCarriedOver : true
  );

  return (
    <AppShell
      breadcrumbs={['Sales Field', carriedOnly ? 'Carried Over Shops' : "Today's Assignments"]}
    >
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">
          {carriedOnly ? 'Carried Over Shops' : "Today's Assigned Shops"}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Log visits with both an updated canonical shop status and non-empty remark.
        </p>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      <Card className="overflow-hidden">
        <div className="divide-y divide-light-border">
          {items.map((item) => (
            <div key={item.id} className="p-lg flex flex-wrap items-center justify-between gap-md">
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
                  {item.projectName} • {item.spokenTo} ({item.contactNumber}) • {item.address}
                </span>
              </div>
              {item.status !== 'Visited' ? (
                <Button variant="sales" onClick={() => setVisitTarget(item)}>
                  Log Visit
                </Button>
              ) : (
                <Badge variant={getShopStatusBadgeVariant(item.statusUpdatedTo ?? '')}>
                  {item.statusUpdatedTo}
                </Badge>
              )}
            </div>
          ))}
          {items.length === 0 && (
            <p className="p-xl text-body-sm text-light-on-surface-secondary">
              No matching shop assignments found.
            </p>
          )}
        </div>
      </Card>

      <LogVisitModal
        assignment={visitTarget}
        loading={visitMutation.isPending}
        error={visitMutation.error?.message}
        onClose={() => setVisitTarget(null)}
        onSubmit={(payload) =>
          visitTarget && visitMutation.mutate({ assignmentId: visitTarget.id, ...payload })
        }
      />
    </AppShell>
  );
}

export function ExecutiveSubmittedShopsPage({ openModalOnMount = false }: { openModalOnMount?: boolean }) {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(openModalOnMount);
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'my-submitted-shops', page],
    queryFn: () =>
      apiRequest<{
        items: ExecutiveAddedShopItem[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/sales/executive-shops?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  return (
    <AppShell breadcrumbs={['Sales Field', 'My Submitted Shops']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">My Submitted Shops</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Field shop submissions sent to Sales Manager for review.
          </p>
        </div>
        <Button variant="sales" icon="add_business" onClick={() => setModalOpen(true)}>
          Submit New Shop
        </Button>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <Card className="overflow-hidden">
          <SerialNumberTable className="w-full text-left border-collapse">
            <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
              <tr>
                <th className="px-lg py-md text-label-md">Shop Name</th>
                <th className="px-lg py-md text-label-md">Project</th>
                <th className="px-lg py-md text-label-md">Contact</th>
                <th className="px-lg py-md text-label-md">Submitted Date</th>
                <th className="px-lg py-md text-label-md">Review Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border">
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-lg py-md font-medium">{item.shopName}</td>
                  <td className="px-lg py-md">{item.projectName}</td>
                  <td className="px-lg py-md tabular-nums">{item.contactNumber}</td>
                  <td className="px-lg py-md tabular-nums">{formatDate(item.addedDate)}</td>
                  <td className="px-lg py-md">
                    <Badge variant={item.reviewStatus === 'Pending' ? 'warning' : 'success'}>
                      {item.reviewStatus}
                    </Badge>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                    No submitted shops found.
                  </td>
                </tr>
              )}
            </tbody>
          </SerialNumberTable>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="submissions"
          />
        </Card>
      )}

      <SubmitNewShopModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmitted={() => {
          setModalOpen(false);
          void qc.invalidateQueries({ queryKey: ['sales', 'my-submitted-shops'] });
        }}
      />
    </AppShell>
  );
}

export function ExecutiveVisitHistoryPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'my-visits', page],
    queryFn: () =>
      apiRequest<{
        items: Array<{
          id: string;
          shopName: string;
          projectName: string;
          assignedDate: string;
          visitedAt: string;
          visitRemark: string;
          statusUpdatedTo: ShopStatus;
        }>;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/sales/my-visits?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  return (
    <AppShell breadcrumbs={['Sales Field', 'Visit History']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">My Visit History</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Completed shop visits logged by you.
        </p>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <Card className="overflow-hidden">
          <SerialNumberTable className="w-full text-left border-collapse">
            <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
              <tr>
                <th className="px-lg py-md text-label-md">Shop Name</th>
                <th className="px-lg py-md text-label-md">Project</th>
                <th className="px-lg py-md text-label-md">Updated Status</th>
                <th className="px-lg py-md text-label-md">Visit Remark</th>
                <th className="px-lg py-md text-label-md">Visited Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border">
              {data.items.map((v) => (
                <tr key={v.id}>
                  <td className="px-lg py-md font-medium">{v.shopName}</td>
                  <td className="px-lg py-md">{v.projectName}</td>
                  <td className="px-lg py-md">
                    <Badge variant={getShopStatusBadgeVariant(v.statusUpdatedTo)}>
                      {v.statusUpdatedTo}
                    </Badge>
                  </td>
                  <td className="px-lg py-md text-body-sm">{v.visitRemark}</td>
                  <td className="px-lg py-md tabular-nums">{formatDate(v.visitedAt)}</td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                    No visit history recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </SerialNumberTable>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="visits"
          />
        </Card>
      )}
    </AppShell>
  );
}
