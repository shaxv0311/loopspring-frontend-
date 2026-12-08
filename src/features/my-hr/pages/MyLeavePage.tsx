import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate, todayIso } from '../../../lib/formatters';
import { useAuthStore } from '../../../stores/auth.store';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { extractApiFieldErrors, type FieldErrors } from '../../../lib/validation';
import type { LeaveRecord } from '../../../types/office';

export function MyLeavePage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const isDeveloper = user?.role === 'DEVELOPER';
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveDate, setLeaveDate] = useState(todayIso());
  const [reason, setReason] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['my', 'leaves', page],
    queryFn: () =>
      apiRequest<{
        items: LeaveRecord[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/my/leaves?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  const applyMutation = useMutation({
    mutationFn: () =>
      apiRequest('/my/leaves', {
        method: 'POST',
        body: JSON.stringify({ leaveDate, reason }),
      }),
    onSuccess: () => {
      setApplyOpen(false);
      setReason('');
      void qc.invalidateQueries({ queryKey: ['my', 'leaves'] });
      void qc.invalidateQueries({ queryKey: ['my', 'attendance'] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/my/leaves/${id}/revoke`, { method: 'PATCH' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['my', 'leaves'] });
      void qc.invalidateQueries({ queryKey: ['my', 'attendance'] });
    },
  });

  const handleApply = (e: FormEvent) => {
    e.preventDefault();
    if (!leaveDate) {
      setFieldErrors({ leaveDate: 'Leave Date is required' });
      return;
    }
    setFieldErrors({});
    applyMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setFieldErrors(parsed.fieldErrors);
      },
    });
  };

  return (
    <AppShell breadcrumbs={['My HR', 'My Leave']}>
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">My Leave History</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            {isDeveloper
              ? 'Submitted leave is immediately ACTIVE (no approval required) and synced as Absent in attendance. You may revoke leave up to and including the leave date.'
              : 'Read-only view of your personal leave records.'}
          </p>
        </div>
        {isDeveloper && (
          <Button icon="add" onClick={() => setApplyOpen(true)}>
            Apply for Leave
          </Button>
        )}
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}
      {revokeMutation.error && <ErrorBanner message={revokeMutation.error.message} />}

      {data && (
        <Card className="overflow-hidden">
          <SerialNumberTable className="w-full text-left border-collapse">
            <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
              <tr>
                <th className="px-lg py-md text-label-md">Leave Date</th>
                <th className="px-lg py-md text-label-md">Submitted Date</th>
                <th className="px-lg py-md text-label-md">Reason</th>
                <th className="px-lg py-md text-label-md">Status</th>
                {isDeveloper && <th className="px-lg py-md text-label-md text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border">
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td className="px-lg py-md tabular-nums">{formatDate(row.leaveDate)}</td>
                  <td className="px-lg py-md tabular-nums">{formatDate(row.submittedDate)}</td>
                  <td className="px-lg py-md text-body-sm">{row.reason || '—'}</td>
                  <td className="px-lg py-md">
                    <Badge variant={row.status === 'ACTIVE' ? 'danger' : 'info'}>
                      {row.status === 'ACTIVE' ? 'ACTIVE' : 'REVOKED'}
                    </Badge>
                  </td>
                  {isDeveloper && (
                    <td className="px-lg py-md text-right">
                      {row.status === 'ACTIVE' && todayIso() <= row.leaveDate ? (
                        <button
                          type="button"
                          onClick={() => revokeMutation.mutate(row.id)}
                          className="text-danger-text hover:underline font-label text-label-md"
                        >
                          Revoke Leave
                        </button>
                      ) : (
                        <span className="text-body-sm text-light-on-surface-secondary">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td
                    colSpan={isDeveloper ? 5 : 4}
                    className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                  >
                    No leave records found.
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
            itemLabel="leave records"
          />
        </Card>
      )}

      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for Leave"
        maxWidth="max-w-md"
      >
        <form className="flex flex-col gap-md" onSubmit={handleApply} noValidate>
          <InputField
            label="Leave Date"
            name="leaveDate"
            type="date"
            min={todayIso()}
            value={leaveDate}
            error={fieldErrors.leaveDate}
            onChange={(e) => setLeaveDate(e.target.value)}
            required
          />
          <TextareaField
            label="Reason (Optional)"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          {applyMutation.error && <ErrorBanner message={applyMutation.error.message} />}
          <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={applyMutation.isPending}>
              Submit Leave (ACTIVE)
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
