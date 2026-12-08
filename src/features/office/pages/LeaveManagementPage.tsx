import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, SelectField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { extractApiFieldErrors, type FieldErrors } from '../../../lib/validation';
import type { EmployeeItem, LeaveRecord } from '../../../types/office';

export function LeaveManagementPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);
  const [selected, setSelected] = useState<LeaveRecord | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<LeaveRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newLeave, setNewLeave] = useState({ employeeId: '', leaveDate: todayIso(), reason: '' });
  const [leaveFieldErrors, setLeaveFieldErrors] = useState<FieldErrors>({});
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [updatingLeaveId, setUpdatingLeaveId] = useState<string | null>(null);

  const queryKey = ['office', 'leaves', search, statusFilter, page] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      return apiRequest<{
        items: LeaveRecord[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/office/leaves?${qs.toString()}`);
    },
  });

  const handleInlineLeaveStatus = async (row: LeaveRecord, nextStatus: 'ACTIVE' | 'REVOKED') => {
    if (nextStatus !== 'REVOKED' || row.status === 'REVOKED') return;
    setStatusFeedback(null);
    const prev = qc.getQueryData<{ items: LeaveRecord[] }>(queryKey);
    setUpdatingLeaveId(row.id);
    if (prev) {
      qc.setQueryData<{ items: LeaveRecord[] }>(queryKey, {
        items: prev.items.map((r) => (r.id === row.id ? { ...r, status: 'REVOKED' } : r)),
      });
    }
    try {
      await apiRequest(`/office/leaves/${row.id}/revoke`, { method: 'PATCH' });
      setStatusFeedback({
        type: 'success',
        message: `Revoked leave for ${row.employeeName}.`,
      });
      void qc.invalidateQueries({ queryKey: ['office', 'leaves'] });
      void qc.invalidateQueries({ queryKey: ['office', 'attendance'] });
    } catch (err) {
      if (prev) qc.setQueryData(queryKey, prev);
      setStatusFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update leave status',
      });
    } finally {
      setUpdatingLeaveId(null);
    }
  };

  const employeesQuery = useQuery({
    queryKey: ['office', 'employees', 'for-leave'],
    queryFn: () => apiRequest<{ items: EmployeeItem[] }>('/office/employees'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/office/leaves', {
        method: 'POST',
        body: JSON.stringify(newLeave),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setNewLeave({ employeeId: '', leaveDate: todayIso(), reason: '' });
      void qc.invalidateQueries({ queryKey: ['office', 'leaves'] });
      void qc.invalidateQueries({ queryKey: ['office', 'attendance'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/office/leaves/${id}/revoke`, { method: 'PATCH' }),
    onSuccess: () => {
      setRevokeTarget(null);
      setSelected(null);
      void qc.invalidateQueries({ queryKey: ['office', 'leaves'] });
      void qc.invalidateQueries({ queryKey: ['office', 'attendance'] });
    },
  });

  const items = data?.items ?? [];
  const activeSelected = selected ?? items[0] ?? null;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (!newLeave.employeeId) errs.employeeId = 'Please select an employee';
    if (!newLeave.leaveDate) errs.leaveDate = 'Leave Date is required';
    if (Object.keys(errs).length > 0) {
      setLeaveFieldErrors(errs);
      return;
    }
    setLeaveFieldErrors({});
    createMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setLeaveFieldErrors(parsed.fieldErrors);
      },
    });
  };

  return (
    <AppShell breadcrumbs={['Office Management', 'Leave Management']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-office-light text-office-accent flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">event_busy</span>
          </div>
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg">Leave Management</h1>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Submitted leaves are automatically marked ACTIVE and synced as Absent in attendance.
              Revoking a leave up to and including the leave date clears the synced Absent entry.
            </p>
          </div>
        </div>
        <Button icon="add" onClick={() => setCreateOpen(true)}>
          Record Leave
        </Button>
      </div>

      {isLoading && <LoadingSkeleton rows={5} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
          <Card className="lg:col-span-2 overflow-hidden">
            <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-md">
              <h2 className="font-headline text-headline-md">Leave Records</h2>
              <div className="flex items-center gap-sm">
                <input
                  type="search"
                  placeholder="Search employee..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated px-md py-xs text-body-sm"
                />
                <div className="w-40">
                  <ResponsiveSelect
                    ariaLabel="Filter leave status"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    size="sm"
                    options={[
                      { value: 'ALL', label: 'All Statuses' },
                      { value: 'ACTIVE', label: 'Active Leave' },
                      { value: 'REVOKED', label: 'Revoked' },
                    ]}
                  />
                </div>
              </div>
            </div>
            {statusFeedback && (
              <div
                className={`mx-xl mt-md px-md py-sm rounded border text-body-sm flex items-center justify-between ${
                  statusFeedback.type === 'error'
                    ? 'bg-danger-light/60 border-danger text-danger-text'
                    : 'bg-success-light/60 border-success text-success-text'
                }`}
              >
                <span>{statusFeedback.message}</span>
                <button type="button" onClick={() => setStatusFeedback(null)} className="underline text-label-sm">
                  Dismiss
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Employee</th>
                    <th className="px-lg py-md text-label-md">Leave Date</th>
                    <th className="px-lg py-md text-label-md">Submitted Date</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                    <th className="px-lg py-md text-label-md text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {items.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setSelected(row)}
                      className="hover:bg-light-elevated/60 cursor-pointer"
                    >
                      <td className="px-lg py-md font-medium">{row.employeeName}</td>
                      <td className="px-lg py-md tabular-nums">{formatDate(row.leaveDate)}</td>
                      <td className="px-lg py-md text-light-on-surface-secondary tabular-nums">
                        {formatDate(row.submittedDate)}
                      </td>
                      <td className="px-lg py-md" onClick={(e) => e.stopPropagation()}>
                        {row.status === 'ACTIVE' ? (
                          <StatusDropdown
                            ariaLabel={`Leave status for ${row.employeeName}`}
                            value={row.status}
                            options={[
                              { value: 'ACTIVE', label: 'Active Leave' },
                              { value: 'REVOKED', label: 'Revoke Leave' },
                            ]}
                            loading={updatingLeaveId === row.id}
                            onChange={(nextStatus) => void handleInlineLeaveStatus(row, nextStatus)}
                          />
                        ) : (
                          <Badge variant="info">Revoked</Badge>
                        )}
                      </td>
                      <td className="px-lg py-md text-right">
                        {row.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRevokeTarget(row);
                            }}
                            className="text-danger-text hover:underline font-label text-label-md"
                          >
                            Revoke Leave
                          </button>
                        ) : (
                          <span className="text-body-sm text-light-on-surface-secondary">
                            Synced to Attendance
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                      >
                        No leave records match your filters.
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
              itemLabel="leave records"
            />
          </Card>

          <Card className="p-xl flex flex-col gap-lg">
            <h2 className="font-headline text-headline-md pb-sm border-b border-light-border">
              Leave Details
            </h2>
            {activeSelected ? (
              <>
                <div className="flex flex-col gap-md text-body-md">
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Selected Employee
                    </span>
                    <span className="font-medium">
                      {activeSelected.employeeName} ({activeSelected.role.replace('_', ' ')})
                    </span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Leave Date
                    </span>
                    <span className="tabular-nums">{formatDate(activeSelected.leaveDate)}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Submitted Date
                    </span>
                    <span className="tabular-nums">{formatDate(activeSelected.submittedDate)}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Reason
                    </span>
                    <span>{activeSelected.reason || '—'}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Attendance Sync
                    </span>
                    <span
                      className={
                        activeSelected.status === 'ACTIVE'
                          ? 'text-danger-text font-medium'
                          : 'text-info-text font-medium'
                      }
                    >
                      {activeSelected.status === 'ACTIVE'
                        ? `Marked Absent on ${formatDate(activeSelected.leaveDate)}`
                        : 'Revoked — synced Absent entry cleared'}
                    </span>
                  </div>
                </div>
                <div className="p-md rounded bg-office-light text-light-on-surface text-body-sm">
                  Revoking an active leave up to and including the leave date automatically removes
                  its auto-synced Absent attendance record.
                </div>
              </>
            ) : (
              <p className="text-body-sm text-light-on-surface-secondary">
                Select a leave record to view details.
              </p>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="Revoke Leave Application?"
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-lg">
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Revoking {revokeTarget?.employeeName}&apos;s leave for{' '}
            {formatDate(revokeTarget?.leaveDate)} will immediately update their attendance record
            from Absent.
          </p>
          {revokeMutation.error && <ErrorBanner message={revokeMutation.error.message} />}
          <div className="flex justify-end gap-sm">
            <Button variant="secondary" onClick={() => setRevokeTarget(null)}>
              Keep Leave
            </Button>
            <Button
              variant="destructive"
              loading={revokeMutation.isPending}
              onClick={() => revokeTarget && revokeMutation.mutate(revokeTarget.id)}
            >
              Confirm Revoke
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Employee Leave (ACTIVE)"
        maxWidth="max-w-md"
      >
        <form className="flex flex-col gap-md" onSubmit={handleCreate} noValidate>
          <SelectField
            label="Employee"
            name="employeeId"
            value={newLeave.employeeId}
            error={leaveFieldErrors.employeeId}
            onChange={(e) => {
              setNewLeave({ ...newLeave, employeeId: e.target.value });
              if (leaveFieldErrors.employeeId) {
                setLeaveFieldErrors({ ...leaveFieldErrors, employeeId: '' });
              }
            }}
            required
          >
            <option value="">Select employee...</option>
            {(employeesQuery.data?.items ?? []).map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.employeeCode})
              </option>
            ))}
          </SelectField>
          <InputField
            label="Leave Date"
            name="leaveDate"
            type="date"
            value={newLeave.leaveDate}
            error={leaveFieldErrors.leaveDate}
            onChange={(e) => setNewLeave({ ...newLeave, leaveDate: e.target.value })}
            required
          />
          <TextareaField
            label="Reason (Optional)"
            rows={3}
            value={newLeave.reason}
            onChange={(e) => setNewLeave({ ...newLeave, reason: e.target.value })}
          />
          {createMutation.error && <ErrorBanner message={createMutation.error.message} />}
          <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Submit ACTIVE Leave
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
