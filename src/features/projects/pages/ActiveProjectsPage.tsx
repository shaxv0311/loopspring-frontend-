import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { useAuthStore } from '../../../stores/auth.store';
import { formatCurrencyINR, formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { InputField, TextareaField } from '../../../components/ui/Input';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type { ProjectPaymentStatus, ProjectSummary } from '../../../types/projects';

function getPaymentStatusVariant(status: ProjectPaymentStatus): 'success' | 'warning' | 'danger' {
  if (status === 'Fully Paid') return 'success';
  if (status === 'Partially Paid') return 'warning';
  return 'danger';
}

export function ActiveProjectsPage() {
  const navigate = useNavigate();
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN');
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const [editing, setEditing] = useState<ProjectSummary | null>(null);
  const [editForm, setEditForm] = useState({ name: '', clientName: '', description: '', startDate: '', estimatedEndDate: '', projectAmount: '', extraProjectAmount: '' });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['projects', 'On Development', page],
    queryFn: () =>
      apiRequest<{
        items: ProjectSummary[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/projects?status=On%20Development&page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  const items = data?.items ?? [];
  const saveProject = useMutation({
    mutationFn: () => apiRequest(`/projects/${editing?.id}`, { method: 'PATCH', body: JSON.stringify({ ...editForm, projectAmount: Number(editForm.projectAmount), extraProjectAmount: Number(editForm.extraProjectAmount), startDate: editForm.startDate || null, estimatedEndDate: editForm.estimatedEndDate || null }) }),
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: ['projects'] }); void qc.invalidateQueries({ queryKey: ['sales', 'shops'] }); },
  });

  return (
    <AppShell breadcrumbs={['Project Management', 'On Development']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <div className="flex items-center gap-sm">
            <h1 className="font-headline text-headline-lg">Active Development Projects</h1>
            <Badge variant="project">{data?.totalRecords ?? items.length} Active</Badge>
          </div>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Active projects in progress across Frontend, Backend, Designing, and Testing.
          </p>
        </div>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon="code_blocks"
          title="No Active Projects"
          description="There are no On Development projects assigned right now."
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto overflow-y-hidden">
            <SerialNumberTable className="w-full text-left border-collapse ls-table">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Project</th>
                  <th className="px-lg py-md text-label-md">Status</th>
                  <th className="px-lg py-md text-label-md">Developers</th>
                  <th className="px-lg py-md text-label-md">Timeline</th>
                  <th className="px-lg py-md text-label-md">Progress</th>
                  <th className="px-lg py-md text-label-md text-right">Total Amount</th>
                  <th className="px-lg py-md text-label-md text-right">Paid Amount</th>
                  <th className="px-lg py-md text-label-md text-right">Unpaid Amount</th>
                  <th className="px-lg py-md text-label-md">Payment Status</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {items.map((proj) => {
                  const payStatus = proj.paymentStatus ?? 'Unpaid';
                  return (
                    <tr key={proj.id} className="hover:bg-light-elevated/60">
                      <td className="px-lg py-md">
                        <div className="flex flex-col">
                          <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                            {proj.name}
                          </span>
                          <span className="text-body-sm text-light-on-surface-secondary">
                            {proj.clientName}
                          </span>
                        </div>
                      </td>
                      <td className="px-lg py-md">
                        <Badge variant="project">{proj.status}</Badge>
                      </td>
                      <td className="px-lg py-md text-body-sm text-light-on-surface-secondary max-w-xs">
                        {proj.developers.map((d) => d.fullName).join(', ') || '—'}
                      </td>
                      <td className="px-lg py-md text-body-sm tabular-nums whitespace-nowrap">
                        <div>Start: {formatDate(proj.startDate)}</div>
                        <div className="text-light-on-surface-secondary">
                          Est. End: {formatDate(proj.estimatedEndDate)}
                        </div>
                      </td>
                      <td className="px-lg py-md min-w-[140px]">
                        <div className="flex justify-between text-label-sm mb-xs">
                          <span className="tabular-nums text-project-accent">
                            {proj.taskStats.progress}%
                          </span>
                          <span className="tabular-nums text-light-on-surface-secondary">
                            {proj.taskStats.completed}/{proj.taskStats.total}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-light-elevated dark:bg-dark-elevated overflow-hidden">
                          <div
                            className="h-full bg-project-accent rounded-full"
                            style={{ width: `${proj.taskStats.progress}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-lg py-md text-right font-medium tabular-nums whitespace-nowrap">
                        {formatCurrencyINR(proj.projectAmount ?? 0)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-success-text whitespace-nowrap">
                        {formatCurrencyINR(proj.paidAmount ?? 0)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-danger-text whitespace-nowrap">
                        {formatCurrencyINR(proj.unpaidAmount ?? 0)}
                      </td>
                      <td className="px-lg py-md">
                        <Badge variant={getPaymentStatusVariant(payStatus)}>{payStatus}</Badge>
                      </td>
                      <td className="px-lg py-md text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-xs">
                          <Button
                            variant="project"
                            icon="folder_open"
                            className="h-8 w-8 !gap-0 !p-0"
                            aria-label={`Open project and tasks for ${proj.name}`}
                            title={`Open project and tasks for ${proj.name}`}
                            onClick={() => navigate(`/projects/${proj.id}`)}
                          />
                          {isAdmin && (
                            <Button
                              variant="secondary"
                              icon="edit"
                              className="h-8 w-8 !gap-0 !p-0"
                              aria-label={`Edit development project ${proj.name}`}
                              title={`Edit development project ${proj.name}`}
                              onClick={() => {
                                setEditing(proj);
                                setEditForm({
                                  name: proj.name,
                                  clientName: proj.clientName,
                                  description: proj.description ?? '',
                                  startDate: proj.startDate ?? '',
                                  estimatedEndDate: proj.estimatedEndDate ?? '',
                                  projectAmount: String(
                                    proj.baseProjectAmount ?? proj.projectAmount ?? 0
                                  ),
                                  extraProjectAmount: String(proj.extraProjectAmount ?? 0),
                                });
                              }}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data?.page ?? page}
            pageSize={data?.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data?.totalRecords ?? items.length}
            totalPages={data?.totalPages}
            onPageChange={(nextPage) => setSearchParams((current) => { current.set('page', String(nextPage)); return current; })}
            itemLabel="projects"
          />
        </Card>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Development Project" maxWidth="max-w-xl">
        <form className="grid grid-cols-1 md:grid-cols-2 gap-md" onSubmit={(event) => { event.preventDefault(); saveProject.mutate(); }}>
          <InputField label="Project Name" value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} required />
          <InputField label="Client / Shop Name" value={editForm.clientName} onChange={(event) => setEditForm({ ...editForm, clientName: event.target.value })} required />
          <TextareaField label="Project Description" rows={2} value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} />
          <InputField label="Project Start Date" type="date" value={editForm.startDate} onChange={(event) => setEditForm({ ...editForm, startDate: event.target.value })} />
          <InputField label="Estimated End Date" type="date" value={editForm.estimatedEndDate} onChange={(event) => setEditForm({ ...editForm, estimatedEndDate: event.target.value })} />
          <InputField label="Estimated Project Amount" type="number" min="0" step="0.01" value={editForm.projectAmount} onChange={(event) => setEditForm({ ...editForm, projectAmount: event.target.value })} required />
          <InputField label="Extra Project Amount" type="number" min="0" step="0.01" value={editForm.extraProjectAmount} onChange={(event) => setEditForm({ ...editForm, extraProjectAmount: event.target.value })} required />
          {saveProject.error && <div className="md:col-span-2"><ErrorBanner message={saveProject.error.message} /></div>}
          <div className="md:col-span-2 flex justify-end gap-sm"><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" variant="project" loading={saveProject.isPending}>Save Project</Button></div>
        </form>
      </Modal>
    </AppShell>
  );
}
