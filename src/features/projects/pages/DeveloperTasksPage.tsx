import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type { ProjectSection, TaskPriority, TaskStatus } from '../../../types/projects';

interface DevTaskRow {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  section: ProjectSection;
  title: string;
  description: string;
  priority?: TaskPriority;
  dueDate?: string | null;
  status: TaskStatus;
  createdAt: string;
}

export function DeveloperTasksPage() {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const queryKey = ['projects', 'my-tasks', page] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () =>
      apiRequest<{
        items: DevTaskRow[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/projects/my-tasks?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  const handleStatusChange = async (task: DevTaskRow, nextStatus: 'In Process' | 'Completed') => {
    setFeedback(null);
    const prev = qc.getQueryData<{ items: DevTaskRow[] }>(queryKey);
    setUpdatingId(task.id);
    if (prev) {
      qc.setQueryData<{ items: DevTaskRow[] }>(queryKey, {
        items: prev.items.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
      });
    }
    try {
      await apiRequest(`/projects/${task.projectId}/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ type: 'success', message: `Task "${task.title}" updated to ${nextStatus}.` });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['dashboard', 'developer'] });
    } catch (err) {
      if (prev) qc.setQueryData(queryKey, prev);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update task status',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AppShell breadcrumbs={['Projects', 'Assigned Tasks']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">My Assigned Tasks</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Tasks assigned to you across your active development projects.
        </p>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {feedback && (
        <div
          className={`px-lg py-sm rounded-lg border text-body-sm flex items-center justify-between ${
            feedback.type === 'error'
              ? 'bg-danger-light/60 border-danger text-danger-text'
              : 'bg-success-light/60 border-success text-success-text'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-label-sm">
            Dismiss
          </button>
        </div>
      )}

      {data && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse ls-table">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Task Title</th>
                  <th className="px-lg py-md text-label-md">Project</th>
                  <th className="px-lg py-md text-label-md">Section</th>
                  <th className="px-lg py-md text-label-md">Priority</th>
                  <th className="px-lg py-md text-label-md">Status</th>
                  <th className="px-lg py-md text-label-md">Due / Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {data.items.map((task) => (
                  <tr key={task.id} className="hover:bg-light-elevated/60">
                    <td className="px-lg py-md font-medium">{task.title}</td>
                    <td className="px-lg py-md">{task.projectName}</td>
                    <td className="px-lg py-md">
                      <Badge variant="project">{task.section}</Badge>
                    </td>
                    <td className="px-lg py-md">
                      <Badge
                        variant={
                          task.priority === 'High'
                            ? 'danger'
                            : task.priority === 'Medium'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {task.priority ?? 'Medium'}
                      </Badge>
                    </td>
                    <td className="px-lg py-md">
                      <StatusDropdown
                        ariaLabel={`Update status for ${task.title}`}
                        value={task.status === 'Completed' ? 'Completed' : 'In Process'}
                        options={['In Process', 'Completed']}
                        loading={updatingId === task.id}
                        onChange={(nextStatus) => void handleStatusChange(task, nextStatus)}
                      />
                    </td>
                    <td className="px-lg py-md tabular-nums">
                      {task.dueDate ? formatDate(task.dueDate) : formatDate(task.createdAt)}
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                      No tasks assigned to you yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="tasks"
          />
        </Card>
      )}
    </AppShell>
  );
}
