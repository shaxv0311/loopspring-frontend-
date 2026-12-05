import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR, formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, TextareaField } from '../../../components/ui/Input';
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
  const [createOpen, setCreateOpen] = useState(false);
  const [newProj, setNewProj] = useState({ name: '', clientName: '', description: '' });
  const [moveTarget, setMoveTarget] = useState<ProjectSummary | null>(null);
  const [moveDates, setMoveDates] = useState({ startDate: todayIso(), estimatedEndDate: '' });
  const [projectAmountInput, setProjectAmountInput] = useState('');
  const [selectedDevIds, setSelectedDevIds] = useState<string[]>([]);
  const [createErrors, setCreateErrors] = useState<FieldErrors>({});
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

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/projects', {
        method: 'POST',
        body: JSON.stringify(newProj),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setNewProj({ name: '', clientName: '', description: '' });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['dashboard', 'admin'] });
    },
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
          projectAmount: Number(projectAmountInput),
        }),
      });
    },
    onSuccess: () => {
      setMoveTarget(null);
      setProjectAmountInput('');
      setSelectedDevIds([]);
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const items = data?.items ?? [];

  const handleCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (newProj.name.trim().length < 2) errs.name = 'Project Name must be at least 2 characters';
    if (newProj.clientName.trim().length < 2) {
      errs.clientName = 'Client Name must be at least 2 characters';
    }
    if (Object.keys(errs).length > 0) {
      setCreateErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setCreateErrors({});
    createMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setCreateErrors(parsed.fieldErrors);
      },
    });
  };

  const handleMove = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    const parsedAmount = Number(projectAmountInput);
    if (projectAmountInput.trim() === '' || Number.isNaN(parsedAmount) || parsedAmount < 0) {
      errs.projectAmount = 'Project Amount must be a valid non-negative number';
    } else if (moveTarget && parsedAmount < (moveTarget.paidAmount ?? 0)) {
      errs.projectAmount = `Project Amount cannot be less than paid amount (${formatCurrencyINR(moveTarget.paidAmount ?? 0)})`;
    }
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
        <Button variant="project" icon="add_circle" onClick={() => setCreateOpen(true)}>
          Create Project
        </Button>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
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
                          setProjectAmountInput(
                            (p.projectAmount ?? 0) > 0 ? String(p.projectAmount) : ''
                          );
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
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Project (Starts On Hold)"
        maxWidth="max-w-md"
      >
        <form className="flex flex-col gap-md" onSubmit={handleCreate} noValidate>
          <InputField
            label="Project Name"
            name="name"
            value={newProj.name}
            error={createErrors.name}
            onChange={(e) => setNewProj({ ...newProj, name: e.target.value })}
            required
          />
          <InputField
            label="Client Name"
            name="clientName"
            value={newProj.clientName}
            error={createErrors.clientName}
            onChange={(e) => setNewProj({ ...newProj, clientName: e.target.value })}
            required
          />
          <TextareaField
            label="Description"
            name="description"
            rows={3}
            value={newProj.description}
            error={createErrors.description}
            onChange={(e) => setNewProj({ ...newProj, description: e.target.value })}
          />
          {createMutation.error && <ErrorBanner message={createMutation.error.message} />}
          <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="project" loading={createMutation.isPending}>
              Save to On Hold
            </Button>
          </div>
        </form>
      </Modal>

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
            <InputField
              label="Project Amount (INR)"
              name="projectAmount"
              type="number"
              min="0"
              step="0.01"
              value={projectAmountInput}
              error={moveErrors.projectAmount}
              onChange={(e) => {
                setProjectAmountInput(e.target.value);
                if (moveErrors.projectAmount) {
                  setMoveErrors({ ...moveErrors, projectAmount: '' });
                }
              }}
              placeholder="e.g. 50000"
              required
            />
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
