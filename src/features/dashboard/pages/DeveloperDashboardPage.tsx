import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card, KpiCard } from '../../../components/ui/Card';
import { paginateItems, PaginationBar } from '../../../components/ui/PaginationBar';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type { ProjectSection, TaskPriority, TaskStatus } from '../../../types/projects';

interface DevDashboardTask {
  id: string;
  projectId: string;
  projectName: string;
  section: ProjectSection;
  title: string;
  description: string;
  priority?: TaskPriority;
  dueDate?: string | null;
  status: TaskStatus;
  assignedAt: string | null;
}

interface DevDashboardData {
  kpis: {
    assignedProjects: number;
    inProcessTasks: number;
    completedTasks: number;
    totalAssignedTasks: number;
    publicTasksAvailable?: number;
  };
  assignedProjects: Array<{
    id: string;
    name: string;
    clientName: string;
    description: string;
    startDate: string | null;
    estimatedEndDate: string | null;
  }>;
  assignedTasks: DevDashboardTask[];
  publicTasks?: DevDashboardTask[];
}

export function DeveloperDashboardPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [bookingTaskId, setBookingTaskId] = useState<string | null>(null);
  const [publicPage, setPublicPage] = useState(1);
  const [assignedPage, setAssignedPage] = useState(1);

  const queryKey = ['dashboard', 'developer'] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => apiRequest<DevDashboardData>('/dashboard/developer'),
  });

  const handleStatusChange = async (task: DevDashboardTask, nextStatus: 'In Process' | 'Completed') => {
    setFeedback(null);
    const prev = qc.getQueryData<DevDashboardData>(queryKey);
    setUpdatingTaskId(task.id);
    if (prev) {
      qc.setQueryData<DevDashboardData>(queryKey, {
        ...prev,
        assignedTasks: prev.assignedTasks.map((t) =>
          t.id === task.id ? { ...t, status: nextStatus } : t
        ),
      });
    }
    try {
      await apiRequest(`/projects/${task.projectId}/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ type: 'success', message: `Task "${task.title}" updated to ${nextStatus}.` });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['projects'] });
    } catch (err) {
      if (prev) qc.setQueryData(queryKey, prev);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update task status',
      });
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleBookTask = async (task: DevDashboardTask) => {
    setFeedback(null);
    setBookingTaskId(task.id);
    try {
      await apiRequest(`/projects/${task.projectId}/tasks/${task.id}/book`, {
        method: 'POST',
      });
      setFeedback({
        type: 'success',
        message: `Task "${task.title}" booked! It has been added to your tasks.`,
      });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['projects'] });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'This task has already been booked by another developer.',
      });
      void qc.invalidateQueries({ queryKey });
    } finally {
      setBookingTaskId(null);
    }
  };

  return (
    <AppShell breadcrumbs={['Developer Workspace']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Developer Dashboard</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Your assigned active projects, claimable public tasks, and assigned development tasks.
        </p>
      </div>

      {isLoading && <LoadingSkeleton rows={5} />}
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
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
            <KpiCard
              label="Assigned Projects"
              value={data.kpis.assignedProjects}
              icon="folder_shared"
              accentClass="bg-project-light text-project-accent"
            />
            <KpiCard
              label="In Process Tasks"
              value={data.kpis.inProcessTasks}
              icon="pending_actions"
              accentClass="bg-project-light text-project-accent"
              valueClass="text-project-accent"
            />
            <KpiCard
              label="Completed Tasks"
              value={data.kpis.completedTasks}
              icon="task_alt"
              accentClass="bg-success-light text-success-text"
              valueClass="text-success-text"
            />
            <KpiCard
              label="Public Tasks Open"
              value={data.kpis.publicTasksAvailable ?? (data.publicTasks?.length ?? 0)}
              icon="bookmark_add"
              accentClass="bg-info-light text-info-text"
            />
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-lg">
            {data.assignedProjects.map((proj) => (
              <Card key={proj.id} className="p-xl flex flex-col justify-between gap-md">
                <div className="flex items-start justify-between gap-md">
                  <div>
                    <h2 className="font-headline text-headline-md">{proj.name}</h2>
                    <span className="text-body-sm text-light-on-surface-secondary">
                      {proj.clientName}
                    </span>
                  </div>
                  <Badge variant="project">On Development</Badge>
                </div>
                <p className="text-body-md text-light-on-surface-secondary">{proj.description}</p>
                <div className="flex items-center justify-between pt-md border-t border-light-border dark:border-dark-border">
                  <span className="text-body-sm text-light-on-surface-secondary tabular-nums">
                    Due {formatDate(proj.estimatedEndDate)}
                  </span>
                  <Button variant="project" onClick={() => navigate(`/projects/${proj.id}`)}>
                    Open Workspace
                  </Button>
                </div>
              </Card>
            ))}
          </section>

          {(data.publicTasks?.length ?? 0) > 0 && (
            <Card className="overflow-hidden">
              <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between">
                <h2 className="font-headline text-headline-md">Available Public Tasks</h2>
                <span className="text-body-sm text-light-on-surface-secondary">
                  Book an unassigned task inside your projects
                </span>
              </div>
              <div className="overflow-x-auto">
                <SerialNumberTable className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border dark:border-dark-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Task Title</th>
                      <th className="px-lg py-md text-label-md">Project</th>
                      <th className="px-lg py-md text-label-md">Section</th>
                      <th className="px-lg py-md text-label-md">Priority</th>
                      <th className="px-lg py-md text-label-md">Due Date</th>
                      <th className="px-lg py-md text-label-md text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border dark:divide-dark-border">
                    {paginateItems(data.publicTasks ?? [], publicPage).items.map((task) => (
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
                        <td className="px-lg py-md tabular-nums">
                          {task.dueDate ? formatDate(task.dueDate) : '—'}
                        </td>
                        <td className="px-lg py-md text-right">
                          <Button
                            variant="project"
                            icon="bookmark_add"
                            loading={bookingTaskId === task.id}
                            onClick={() => void handleBookTask(task)}
                            className="px-md py-xs text-label-sm"
                          >
                            Book Task
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </SerialNumberTable>
              </div>
              <PaginationBar
                page={publicPage}
                totalRecords={(data.publicTasks ?? []).length}
                onPageChange={setPublicPage}
                itemLabel="public tasks"
              />
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between">
              <h2 className="font-headline text-headline-md">My Assigned Tasks</h2>
              <span className="text-body-sm text-light-on-surface-secondary">
                Update status of tasks assigned to you
              </span>
            </div>
            <div className="overflow-x-auto">
              <SerialNumberTable className="w-full text-left border-collapse ls-table">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border dark:border-dark-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Task Title</th>
                    <th className="px-lg py-md text-label-md">Project</th>
                    <th className="px-lg py-md text-label-md">Section</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                    <th className="px-lg py-md text-label-md text-right">Workspace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border">
                  {paginateItems(data.assignedTasks, assignedPage).items.map((task) => (
                    <tr key={task.id} className="hover:bg-light-elevated/60">
                      <td className="px-lg py-md font-medium">{task.title}</td>
                      <td className="px-lg py-md">{task.projectName}</td>
                      <td className="px-lg py-md">
                        <Badge variant="project">{task.section}</Badge>
                      </td>
                      <td className="px-lg py-md">
                        <StatusDropdown
                          ariaLabel={`Update task status for ${task.title}`}
                          value={task.status === 'Completed' ? 'Completed' : 'In Process'}
                          options={['In Process', 'Completed']}
                          loading={updatingTaskId === task.id}
                          onChange={(nextStatus) => void handleStatusChange(task, nextStatus)}
                        />
                      </td>
                      <td className="px-lg py-md text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${task.projectId}`)}
                          className="text-project-accent hover:underline font-label text-label-sm"
                        >
                          Open Project
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.assignedTasks.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                        No tasks currently assigned to you. Book a Public task above or open an assigned project.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
            </div>
            <PaginationBar
              page={assignedPage}
              totalRecords={data.assignedTasks.length}
              onPageChange={setAssignedPage}
              itemLabel="tasks"
            />
          </Card>
        </>
      )}
    </AppShell>
  );
}
