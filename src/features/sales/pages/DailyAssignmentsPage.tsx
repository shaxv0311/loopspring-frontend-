import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { paginateItems, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type {
  AssignmentOverviewRow,
  DailyAssignmentItem,
  ShopItem,
} from '../../../types/sales';

export function DailyAssignmentsPage() {
  const qc = useQueryClient();
  const [date, setDate] = useState(todayIso());
  const [selectedExecId, setSelectedExecId] = useState('');
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>([]);
  const [dirtySelection, setDirtySelection] = useState(false);
  const [shopSearch, setShopSearch] = useState('');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [overviewPage, setOverviewPage] = useState(1);

  useEffect(() => {
    setOverviewPage(1);
  }, [date]);

  const overviewQuery = useQuery({
    queryKey: ['sales', 'assignments', 'overview', date],
    queryFn: () =>
      apiRequest<{ date: string; items: AssignmentOverviewRow[] }>(
        `/sales/assignments/overview?date=${date}`
      ),
  });

  const queueQuery = useQuery({
    queryKey: ['sales', 'assignments', 'list', date, selectedExecId],
    queryFn: () =>
      apiRequest<{
        date: string;
        businessDate: string;
        isPastDate: boolean;
        items: DailyAssignmentItem[];
      }>(`/sales/assignments?date=${date}&executiveId=${selectedExecId}`),
    enabled: Boolean(selectedExecId),
  });

  const shopsQuery = useQuery({
    queryKey: ['sales', 'shops', 'assignable'],
    queryFn: () => apiRequest<{ items: ShopItem[] }>('/sales/shops'),
  });

  const businessDate = queueQuery.data?.businessDate ?? todayIso();
  const isPastDate = date < businessDate;

  // Synchronize checkboxes when date/executive changes without overwriting unsaved edits on query refresh.
  useEffect(() => {
    setDirtySelection(false);
  }, [date, selectedExecId]);

  useEffect(() => {
    if (dirtySelection) return;
    if (!selectedExecId || !queueQuery.data) {
      setSelectedShopIds([]);
      return;
    }
    const uniqueAssignedIds = Array.from(new Set(queueQuery.data.items.map((item) => item.shopId)));
    setSelectedShopIds(uniqueAssignedIds);
  }, [date, selectedExecId, queueQuery.data, dirtySelection]);

  const syncMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ addedCount: number; removedCount: number }>('/sales/assignments/sync', {
        method: 'PUT',
        body: JSON.stringify({
          executiveId: selectedExecId,
          assignedDate: date,
          shopIds: selectedShopIds,
        }),
      }),
    onSuccess: (res) => {
      setDirtySelection(false);
      setSaveMessage(
        `Assignments saved for ${formatDate(date)} (${selectedShopIds.length} selected, +${res.addedCount} added, -${res.removedCount} removed).`
      );
      void qc.invalidateQueries({ queryKey: ['sales', 'assignments'] });
      void qc.invalidateQueries({ queryKey: ['dashboard', 'sales-manager'] });
    },
  });

  const assignedItems = queueQuery.data?.items ?? [];
  const carriedOverItems = useMemo(
    () => assignedItems.filter((item) => item.isCarriedOver || item.status === 'Carried Over'),
    [assignedItems]
  );
  const carriedOverShopIdSet = useMemo(
    () => new Set(carriedOverItems.map((i) => i.shopId)),
    [carriedOverItems]
  );
  const visitedShopIdSet = useMemo(
    () => new Set(assignedItems.filter((i) => i.status === 'Visited').map((i) => i.shopId)),
    [assignedItems]
  );

  const regularShops = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    return (shopsQuery.data?.items ?? []).filter((shop) => {
      if (carriedOverShopIdSet.has(shop.id)) return false;
      if (isPastDate && !selectedShopIds.includes(shop.id)) return false;
      if (!q) return true;
      return (
        shop.shopName.toLowerCase().includes(q) ||
        shop.projectName.toLowerCase().includes(q)
      );
    });
  }, [shopsQuery.data?.items, carriedOverShopIdSet, isPastDate, selectedShopIds, shopSearch]);

  const toggleShop = (shopId: string) => {
    if (isPastDate || !selectedExecId) return;
    if (visitedShopIdSet.has(shopId)) return;
    setSaveMessage(null);
    setDirtySelection(true);
    setSelectedShopIds((prev) =>
      prev.includes(shopId) ? prev.filter((x) => x !== shopId) : [...prev, shopId]
    );
  };

  return (
    <AppShell breadcrumbs={['Sales Management', 'Daily Assignments']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-sales-light text-sales-text flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">assignment</span>
          </div>
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg">Daily Assignments</h1>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Manage assigned and carried-over shops per Sales Executive and date.
            </p>
          </div>
        </div>
        <input
          type="date"
          aria-label="Assignment Date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setSaveMessage(null);
          }}
          className="rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-md py-sm text-body-md"
        />
      </div>

      {isPastDate && (
        <div className="p-md rounded-lg border border-warning/40 bg-warning-light/40 text-warning-text text-body-sm flex items-center gap-sm">
          <span className="material-symbols-outlined text-[18px]">history</span>
          <span>
            Historical date ({formatDate(date)}): Viewing past assignments is read-only. Select a
            Sales Executive below to view their historical records.
          </span>
        </div>
      )}

      {overviewQuery.isLoading && <LoadingSkeleton rows={4} />}
      {overviewQuery.error && (
        <ErrorBanner
          message={overviewQuery.error.message}
          onRetry={() => void overviewQuery.refetch()}
        />
      )}

      {overviewQuery.data && (
        <Card className="overflow-hidden">
          <div className="px-xl py-lg border-b border-light-border flex items-center justify-between">
            <h2 className="font-headline text-headline-md">
              Executive Assignment Overview — {formatDate(date)}
            </h2>
            <span className="text-body-sm text-light-on-surface-secondary">
              Click an executive row to inspect or manage
            </span>
          </div>
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse ls-table">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Executive Name</th>
                  <th className="px-lg py-md text-label-md text-right">Total Assigned</th>
                  <th className="px-lg py-md text-label-md text-right">Visited Shops</th>
                  <th className="px-lg py-md text-label-md text-right">Pending Shops</th>
                  <th className="px-lg py-md text-label-md text-right">Carried-over</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {paginateItems(overviewQuery.data.items, overviewPage).items.map((row) => (
                  <tr
                    key={row.executiveId}
                    onClick={() => {
                      setSelectedExecId(row.executiveId);
                      setSaveMessage(null);
                    }}
                    className={`hover:bg-light-elevated/60 cursor-pointer ${
                      selectedExecId === row.executiveId ? 'bg-sales-light/30' : ''
                    }`}
                  >
                    <td className="px-lg py-md font-medium">{row.executiveName}</td>
                    <td className="px-lg py-md text-right tabular-nums">{row.totalAssigned}</td>
                    <td className="px-lg py-md text-right tabular-nums text-success-text font-medium">
                      {row.visitedShops}
                    </td>
                    <td className="px-lg py-md text-right tabular-nums text-sales-text font-medium">
                      {row.pendingShops}
                    </td>
                    <td className="px-lg py-md text-right tabular-nums text-warning-text font-medium">
                      {row.carriedOverShops}
                    </td>
                  </tr>
                ))}
                {overviewQuery.data.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                      No executives found for this date.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={overviewPage}
            totalRecords={overviewQuery.data.items.length}
            onPageChange={setOverviewPage}
            itemLabel="executives"
          />
        </Card>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        <Card className="lg:col-span-5 p-xl flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md">
            {isPastDate ? `Assigned Shops (${formatDate(date)})` : `Assign Shops for ${formatDate(date)}`}
          </h2>
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-md">Select Sales Executive</span>
            <ResponsiveSelect
              ariaLabel="Select Sales Executive"
              placeholder="Select Sales Executive..."
              value={selectedExecId}
              onChange={(val) => {
                setSelectedExecId(val);
                setSaveMessage(null);
              }}
              options={[
                { value: '', label: 'Select Sales Executive...' },
                ...(overviewQuery.data?.items ?? []).map((ex) => ({
                  value: ex.executiveId,
                  label: `${ex.executiveName} (${ex.totalAssigned} assigned)`,
                })),
              ]}
            />
          </div>

          {!selectedExecId ? (
            <p className="p-md rounded bg-light-elevated dark:bg-dark-elevated text-body-sm text-light-on-surface-secondary">
              Please select a Sales Executive to view {isPastDate ? 'historical records' : 'and manage daily shop assignments'}.
            </p>
          ) : (
            <>
              {/* Carried-Over Shops section with checkboxes */}
              {carriedOverItems.length > 0 && (
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-warning-text flex items-center gap-xs">
                    <span className="material-symbols-outlined text-[16px]">history</span>
                    Carried-Over Shops ({carriedOverItems.length})
                  </span>
                  <div className="border border-warning/40 rounded divide-y divide-light-border max-h-48 overflow-y-auto bg-warning-light/10">
                    {carriedOverItems.map((item) => {
                      const isVisited = item.status === 'Visited';
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center gap-md p-md ${
                            isPastDate || isVisited ? 'cursor-default opacity-80' : 'hover:bg-light-elevated cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedShopIds.includes(item.shopId)}
                            disabled={isPastDate || isVisited}
                            onChange={() => toggleShop(item.shopId)}
                            className="rounded border-light-border text-sales-text focus:ring-sales-accent"
                          />
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className="font-medium text-body-sm truncate">{item.shopName}</span>
                            <span className="text-[11px] text-light-on-surface-secondary">
                              Carried from {formatDate(item.originalAssignedDate)} • {item.status}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Regular / Assignable Shops */}
              <div className="flex flex-col gap-xs">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-md">
                    {isPastDate ? 'Assigned Regular Shops' : 'All Shops'}
                  </span>
                  <input
                    type="search"
                    placeholder="Filter shops..."
                    value={shopSearch}
                    onChange={(e) => setShopSearch(e.target.value)}
                    className="w-40 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-sm py-xs text-body-sm"
                  />
                </div>
                <div className="border border-light-border dark:border-dark-border rounded divide-y divide-light-border max-h-64 overflow-y-auto">
                  {regularShops.map((shop) => {
                    const isVisited = visitedShopIdSet.has(shop.id);
                    const isChecked = selectedShopIds.includes(shop.id);
                    return (
                      <label
                        key={shop.id}
                        className={`flex items-center gap-md p-md ${
                          isPastDate || isVisited
                            ? 'cursor-default opacity-80'
                            : 'hover:bg-light-elevated cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isPastDate || isVisited}
                          onChange={() => toggleShop(shop.id)}
                          className="rounded border-light-border text-sales-text focus:ring-sales-accent"
                        />
                        <div className="flex flex-col flex-1 min-w-0">
                          <span className="font-medium text-body-sm truncate">{shop.shopName}</span>
                          <span className="text-[11px] text-light-on-surface-secondary truncate">
                            {shop.projectName} • {shop.status}
                            {isVisited ? ' • Visited' : ''}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                  {regularShops.length === 0 && (
                    <p className="p-md text-body-sm text-light-on-surface-secondary">
                      {isPastDate
                        ? 'No regular shops assigned for this date.'
                        : 'No matching shops.'}
                    </p>
                  )}
                </div>
              </div>

              {saveMessage && (
                <p className="text-body-sm text-success-text bg-success-light/40 px-md py-xs rounded">
                  {saveMessage}
                </p>
              )}
              {syncMutation.error && <ErrorBanner message={syncMutation.error.message} />}

              {!isPastDate && (
                <Button
                  variant="sales"
                  disabled={!selectedExecId}
                  loading={syncMutation.isPending}
                  onClick={() => syncMutation.mutate()}
                  className="w-full"
                >
                  Save / Assign Selected Shops ({selectedShopIds.length})
                </Button>
              )}
            </>
          )}
        </Card>

        <Card className="lg:col-span-7 overflow-hidden">
          <div className="px-xl py-lg border-b border-light-border flex items-center justify-between">
            <h2 className="font-headline text-headline-md">Executive&apos;s Queue</h2>
            <span className="text-body-sm text-light-on-surface-secondary">
              {selectedExecId ? `${assignedItems.length} shop(s) on ${formatDate(date)}` : 'Select executive'}
            </span>
          </div>
          <div className="divide-y divide-light-border">
            {!selectedExecId ? (
              <p className="p-xl text-body-sm text-light-on-surface-secondary">
                Select a Sales Executive to inspect their queue for {formatDate(date)}.
              </p>
            ) : (
              <>
                {assignedItems.map((item) => (
                  <div key={item.id} className="p-lg flex items-center justify-between gap-md">
                    <div className="flex flex-col gap-xs">
                      <div className="flex items-center gap-sm">
                        <span className="font-medium text-body-md">{item.shopName}</span>
                        {item.isCarriedOver && <Badge variant="warning">Carried Over</Badge>}
                      </div>
                      <span className="text-body-sm text-light-on-surface-secondary">
                        Original Date: {formatDate(item.originalAssignedDate)} •{' '}
                        {item.visitRemark ?? 'Awaiting status & remark'}
                      </span>
                    </div>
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
                ))}
                {assignedItems.length === 0 && (
                  <p className="p-xl text-body-sm text-light-on-surface-secondary">
                    No shops assigned to this executive on {formatDate(date)}.
                  </p>
                )}
              </>
            )}
          </div>
        </Card>
      </section>
    </AppShell>
  );
}
