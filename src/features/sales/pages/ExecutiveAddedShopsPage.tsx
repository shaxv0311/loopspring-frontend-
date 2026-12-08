import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatDate } from '../../../lib/formatters';
import { useAuthStore } from '../../../stores/auth.store';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  isValidPhone,
  type FieldErrors,
} from '../../../lib/validation';
import type { ExecutiveAddedShopItem } from '../../../types/sales';

export function ExecutiveAddedShopsPage() {
  const availableYears = useAvailableYears('executiveShops');
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [page, setPage] = useState(1);
  const [editingRow, setEditingRow] = useState<ExecutiveAddedShopItem | null>(null);
  const [editFieldErrors, setEditFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    setPage(1);
  }, [month, year]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'executive-shops', month, year, page],
    queryFn: () =>
      apiRequest<{
        items: ExecutiveAddedShopItem[];
        pendingCount?: number;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/sales/executive-shops?month=${month}&year=${year}&page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  const reviewMutation = useMutation({
    mutationFn: (params: {
      id: string;
      action: 'Move to main list' | 'On Development' | 'Completed' | 'Already in my list';
    }) =>
      apiRequest(`/sales/executive-shops/${params.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ action: params.action }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const editMutation = useMutation({
    mutationFn: (row: ExecutiveAddedShopItem) =>
      apiRequest(`/sales/executive-shops/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          shopName: row.shopName,
          projectName: row.projectName,
          spokenTo: row.spokenTo,
          contactNumber: row.contactNumber,
          address: row.address,
          initialRemark: row.initialRemark,
        }),
      }),
    onSuccess: () => {
      setEditingRow(null);
      setEditFieldErrors({});
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleSaveEdit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingRow) return;
    const errs: FieldErrors = {};
    if (editingRow.shopName.trim().length < 2) {
      errs.shopName = 'Shop Name must be at least 2 characters';
    }
    if (editingRow.projectName.trim().length < 2) {
      errs.projectName = 'Project Name must be at least 2 characters';
    }
    if (!isValidPhone(editingRow.contactNumber)) {
      errs.contactNumber = 'Contact Number must be a valid 6–20 digit phone number';
    }
    if (editingRow.address.trim().length < 2) {
      errs.address = 'Address must be at least 2 characters';
    }
    if (Object.keys(errs).length > 0) {
      setEditFieldErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setEditFieldErrors({});
    editMutation.mutate(editingRow, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setEditFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const items = data?.items ?? [];
  const pendingCount = data?.pendingCount ?? items.filter((i) => i.reviewStatus === 'Pending').length;

  return (
    <AppShell breadcrumbs={['Sales Management', 'Executive-Added Shops']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-sales-light text-sales-text flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">add_business</span>
          </div>
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <h1 className="font-headline text-headline-lg">Executive-Added Shops</h1>
              <Badge variant="sales">{pendingCount} Pending Review</Badge>
            </div>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Field submissions held separately for Sales Manager review before entering the main
              shop list.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-sm">
          <div className="w-36">
            <ResponsiveSelect
              ariaLabel="Filter month"
              value={String(month)}
              onChange={(v) => setMonth(Number(v))}
              options={Array.from({ length: 12 }, (_, i) => ({
                value: String(i + 1),
                label: new Date(2026, i, 1).toLocaleString('en-US', { month: 'long' }),
              }))}
            />
          </div>
          <div className="w-28">
            <ResponsiveSelect
              ariaLabel="Filter year"
              value={String(year)}
              onChange={(v) => setYear(Number(v))}
              options={availableYears.map((y) => ({
                value: String(y),
                label: String(y),
              }))}
            />
          </div>
        </div>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}
      {reviewMutation.error && <ErrorBanner message={reviewMutation.error.message} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Shop Name</th>
                  <th className="px-lg py-md text-label-md">Added By</th>
                  <th className="px-lg py-md text-label-md">Added Date</th>
                  <th className="px-lg py-md text-label-md">Contact</th>
                  <th className="px-lg py-md text-label-md">Address</th>
                  <th className="px-lg py-md text-label-md">Project</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {items.map((row) => (
                  <tr key={row.id} className="hover:bg-light-elevated/60">
                    <td className="px-lg py-md font-medium">{row.shopName}</td>
                    <td className="px-lg py-md">{row.addedByName}</td>
                    <td className="px-lg py-md tabular-nums text-light-on-surface-secondary">
                      {formatDate(row.addedDate)}
                    </td>
                    <td className="px-lg py-md tabular-nums">{row.contactNumber}</td>
                    <td className="px-lg py-md text-body-sm text-light-on-surface-secondary">
                      {row.address}
                    </td>
                    <td className="px-lg py-md">{row.projectName}</td>
                    <td className="px-lg py-md text-right">
                      <div className="inline-flex items-center gap-md justify-end">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditFieldErrors({});
                              editMutation.reset();
                              setEditingRow({ ...row });
                            }}
                            className="text-sales-text hover:underline font-label text-label-md"
                          >
                            Edit
                          </button>
                        )}
                        {row.reviewStatus === 'Pending' ? (
                          <div className="inline-block text-left">
                            <StatusDropdown
                              ariaLabel={`Review action for ${row.shopName}`}
                              value=""
                              placeholder="Choose Action..."
                              loading={reviewMutation.isPending}
                              options={[
                                'Move to main list',
                                'On Development',
                                'Completed',
                                'Already in my list',
                              ]}
                              onChange={(val) => {
                                if (val) {
                                  reviewMutation.mutate({
                                    id: row.id,
                                    action: val as
                                      | 'Move to main list'
                                      | 'On Development'
                                      | 'Completed'
                                      | 'Already in my list',
                                  });
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <Badge variant={row.reviewStatus === 'Completed' ? 'success' : 'info'}>
                            {row.reviewStatus}
                          </Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No executive-added shop submissions found for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data?.page ?? page}
            pageSize={data?.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data?.totalRecords ?? items.length}
            totalPages={data?.totalPages}
            onPageChange={setPage}
            itemLabel="submissions"
          />
        </Card>
      )}

      <Modal
        open={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        title="Edit Executive-Added Shop"
        maxWidth="max-w-lg"
      >
        {editingRow && (
          <form className="flex flex-col gap-md" onSubmit={handleSaveEdit} noValidate>
            <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated text-body-sm text-light-on-surface-secondary">
              Submitted by Sales Executive:{' '}
              <strong className="text-light-on-surface">{editingRow.addedByName}</strong>{' '}
              (attribution preserved)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Shop Name"
                name="shopName"
                value={editingRow.shopName}
                error={editFieldErrors.shopName}
                onChange={(e) => setEditingRow({ ...editingRow, shopName: e.target.value })}
                required
              />
              <InputField
                label="Project Name"
                name="projectName"
                value={editingRow.projectName}
                error={editFieldErrors.projectName}
                onChange={(e) => setEditingRow({ ...editingRow, projectName: e.target.value })}
                required
              />
              <InputField
                label="Spoken To"
                name="spokenTo"
                value={editingRow.spokenTo}
                onChange={(e) => setEditingRow({ ...editingRow, spokenTo: e.target.value })}
              />
              <InputField
                label="Contact Number"
                name="contactNumber"
                value={editingRow.contactNumber}
                error={editFieldErrors.contactNumber}
                onChange={(e) => setEditingRow({ ...editingRow, contactNumber: e.target.value })}
                required
              />
            </div>
            <InputField
              label="Address"
              name="address"
              value={editingRow.address}
              error={editFieldErrors.address}
              onChange={(e) => setEditingRow({ ...editingRow, address: e.target.value })}
              required
            />
            <TextareaField
              label="Initial Remark"
              rows={3}
              value={editingRow.initialRemark}
              onChange={(e) => setEditingRow({ ...editingRow, initialRemark: e.target.value })}
            />
            {editMutation.error && <ErrorBanner message={editMutation.error.message} />}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setEditingRow(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="sales" loading={editMutation.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
