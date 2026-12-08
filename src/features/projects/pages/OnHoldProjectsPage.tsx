import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  type FieldErrors,
} from '../../../lib/validation';
import type { ProjectSummary } from '../../../types/projects';

interface DevOption {
  id: string;
  employeeCode: string;
  fullName: string;
}

export function OnHoldProjectsPage() {
  const qc = useQueryClient();
  const [moveTarget, setMoveTarget] = useState<ProjectSummary | null>(null);
  const [moveDates, setMoveDates] = useState({ startDate: todayIso(), estimatedEndDate: '' });
  const [selectedDevIds, setSelectedDevIds] = useState<string[]>([]);
  const [moveErrors, setMoveErrors] = useState<FieldErrors>({});
  const [page, setPage] = useState(1);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['projects', 'On Hold', page],
    queryFn: () =>
      apiRequest<{
        items: ProjectSummary[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/projects?status=On%20Hold&page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  const devsQuery = useQuery({
    queryKey: ['office', 'developers'],
    queryFn: () => apiRequest<{ items: DevOption[] }>('/office/employees/developers'),
  });

  const moveMutation = useMutation({
    mutationFn: () => {
      if (!moveTarget) throw new Error('No project selected');
      return apiRequest(`/projects/${moveTarget.id}/move-to-development`, {
        method: 'POST',
        body: JSON.stringify({
          startDate: moveDates.startDate,
          estimatedEndDate: moveDates.estimatedEndDate,
          developerIds: selectedDevIds,
        }),
      });
    },
    onSuccess: () => {
      setMoveTarget(null);
      setSelectedDevIds([]);
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const items = data?.items ?? [];

  const handleMove = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (!moveDates.startDate) errs.startDate = 'Start Date is required';
    if (!moveDates.estimatedEndDate) errs.estimatedEndDate = 'Estimated End Date is required';
    if (
      moveDates.startDate &&
      moveDates.estimatedEndDate &&
      moveDates.estimatedEndDate < moveDates.startDate
    ) {
      errs.estimatedEndDate = 'Estimated End Date must be on or after Start Date';
    }
    if (selectedDevIds.length === 0) {
      errs.developerIds = 'Please select at least one developer';
    }
    if (Object.keys(errs).length > 0) {
      setMoveErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setMoveErrors({});
    moveMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setMoveErrors(parsed.fieldErrors);
      },
    });
  };

  return (
    <AppShell breadcrumbs={['Project Management', 'On Hold Projects']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-project-light text-project-accent flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">pause_circle</span>
          </div>
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <h1 className="font-headline text-headline-lg">On Hold Projects</h1>
              <Badge variant="warning">{data?.totalRecords ?? items.length} On Hold</Badge>
            </div>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Admin-only staging queue. All new projects and Sales conversions start in On Hold
              before developer assignment.
            </p>
          </div>
        </div>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Project Name</th>
                  <th className="px-lg py-md text-label-md">Client Name</th>
                  <th className="px-lg py-md text-label-md">Description</th>
                  <th className="px-lg py-md text-label-md">Source</th>
                  <th className="px-lg py-md text-label-md">Created Date</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {items.map((p) => (
                  <tr key={p.id} className="hover:bg-light-elevated/60">
                    <td className="px-lg py-md font-medium">{p.name}</td>
                    <td className="px-lg py-md">{p.clientName}</td>
                    <td className="px-lg py-md text-body-sm text-light-on-surface-secondary">
                      {p.description || '—'}
                    </td>
                    <td className="px-lg py-md">
                      <Badge variant={p.source === 'SALES_MANAGER' ? 'sales' : 'office'}>
                        {p.source === 'SALES_MANAGER' ? 'Sales Manager' : 'Admin'}
                      </Badge>
                    </td>
                    <td className="px-lg py-md tabular-nums text-light-on-surface-secondary">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="px-lg py-md text-right">
                      <Button
                        variant="project"
                        className="px-md py-xs text-label-sm"
                        onClick={() => {
                          setMoveTarget(p);
                          setMoveErrors({});
                          setMoveDates({ startDate: todayIso(), estimatedEndDate: todayIso() });
                          setSelectedDevIds([]);
                        }}
                      >
                        Move to Development
                      </Button>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No projects currently On Hold.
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
            itemLabel="projects"
          />
        </Card>
      )}

      <Modal
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        title="Move to Development"
        maxWidth="max-w-lg"
      >
        {moveTarget && (
          <form className="flex flex-col gap-lg" onSubmit={handleMove} noValidate>
            <div className="p-md rounded bg-project-light text-light-on-surface text-body-sm">
              Project: <strong>{moveTarget.name}</strong> ({moveTarget.clientName}). Four fixed
              sections (Frontend, Backend, Designing, Testing) will be initialized.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Start Date"
                name="startDate"
                type="date"
                value={moveDates.startDate}
                error={moveErrors.startDate}
                onChange={(e) => setMoveDates({ ...moveDates, startDate: e.target.value })}
                required
              />
              <InputField
                label="Estimated End Date"
                name="estimatedEndDate"
                type="date"
                value={moveDates.estimatedEndDate}
                error={moveErrors.estimatedEndDate}
                onChange={(e) =>
                  setMoveDates({ ...moveDates, estimatedEndDate: e.target.value })
                }
                required
              />
            </div>
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md">
                Assign Developers (Developers only; excludes Admin &amp; Sales)
              </span>
              <div
                className={`border rounded divide-y divide-light-border max-h-48 overflow-y-auto ${
                  moveErrors.developerIds ? 'border-danger' : 'border-light-border dark:border-dark-border'
                }`}
              >
                {(devsQuery.data?.items ?? []).map((dev) => (
                  <label key={dev.id} className="flex items-center gap-md p-md cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedDevIds.includes(dev.id)}
                      onChange={() => {
                        setSelectedDevIds((prev) =>
                          prev.includes(dev.id)
                            ? prev.filter((x) => x !== dev.id)
                            : [...prev, dev.id]
                        );
                        if (moveErrors.developerIds) {
                          setMoveErrors({ ...moveErrors, developerIds: '' });
                        }
                      }}
                      className="rounded text-project-accent"
                    />
                    <span>
                      {dev.fullName} ({dev.employeeCode})
                    </span>
                  </label>
                ))}
              </div>
              {moveErrors.developerIds && (
                <span role="alert" className="font-body text-body-sm text-danger-text dark:text-danger">
                  {moveErrors.developerIds}
                </span>
              )}
            </div>
            {moveMutation.error && <ErrorBanner message={moveMutation.error.message} />}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setMoveTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="project" loading={moveMutation.isPending}>
                Confirm &amp; Activate
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
