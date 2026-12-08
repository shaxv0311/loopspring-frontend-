import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR, formatDate, todayIso } from '../../../lib/formatters';
import { useAuthStore } from '../../../stores/auth.store';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, SelectField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { paginateItems, PaginationBar } from '../../../components/ui/PaginationBar';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import {
  PROJECT_SECTIONS,
  TASK_PRIORITIES,
  type ProjectPaymentStatus,
  type ProjectSection,
  type ProjectTaskItem,
  type ProjectTransactionItem,
  type TaskPriority,
} from '../../../types/projects';

interface ProjectDetailsResponse {
  project: {
    id: string;
    name: string;
    clientName: string;
    description: string;
    status: string;
    projectAmount: number;
    baseProjectAmount?: number;
    extraProjectAmount?: number;
    paidAmount: number;
    unpaidAmount: number;
    paymentStatus: ProjectPaymentStatus;
    startDate: string | null;
    estimatedEndDate: string | null;
  };
  developers: Array<{
    employeeId: string;
    employeeCode: string;
    fullName: string;
    email: string;
    role?: string;
  }>;
  tasks: ProjectTaskItem[];
  history: Array<{
    id: string;
    description: string;
    statusLabel: string;
    createdAt: string;
    actorName: string | null;
  }>;
  transactions?: ProjectTransactionItem[];
  stats: {
    total: number;
    public: number;
    inProcess: number;
    completed: number;
    progress: number;
  };
}

function getPaymentStatusVariant(status: ProjectPaymentStatus): 'success' | 'warning' | 'danger' {
  if (status === 'Fully Paid') return 'success';
  if (status === 'Partially Paid') return 'warning';
  return 'danger';
}

function getTransactionTypeVariant(
  txType: string
): 'success' | 'danger' | 'project' | 'info' {
  if (txType === 'Payment') return 'success';
  if (txType === 'Deduction') return 'danger';
  if (txType === 'Extra Amount') return 'info';
  return 'project';
}

const PRIORITY_BADGE_VARIANT: Record<TaskPriority, 'neutral' | 'warning' | 'danger'> = {
  Low: 'neutral',
  Medium: 'warning',
  High: 'danger',
};

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN';
  const isDeveloper = user?.role === 'DEVELOPER';

  const [tab, setTab] = useState<'overview' | 'tasks' | 'team' | 'history' | 'transactions'>('tasks');
  const [activeSection, setActiveSection] = useState<ProjectSection>('Frontend');
  const [taskPage, setTaskPage] = useState(1);
  const [teamPage, setTeamPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [txPage, setTxPage] = useState(1);

  useEffect(() => {
    setTaskPage(1);
  }, [activeSection]);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTaskItem | null>(null);
  const [deletingTask, setDeletingTask] = useState<ProjectTaskItem | null>(null);
  const [assignTeamOpen, setAssignTeamOpen] = useState(false);
  const [selectedTeamDevIds, setSelectedTeamDevIds] = useState<string[]>([]);
  const [removingDev, setRemovingDev] = useState<{
    employeeId: string;
    fullName: string;
  } | null>(null);
  const [taskFieldErrors, setTaskFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [bookingTaskId, setBookingTaskId] = useState<string | null>(null);
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<ProjectTransactionItem | null>(null);
  const [transactionForm, setTransactionForm] = useState({ transactionDate: '', amount: '', paymentMode: 'Bank Transfer', referenceNumber: '', description: '' });
  const [paymentForm, setPaymentForm] = useState({
    transactionType: 'Payment' as 'Payment' | 'Deduction',
    transactionDate: todayIso(),
    amount: '',
    paymentMode: 'Bank Transfer',
    referenceNumber: '',
    description: '',
  });
  const [paymentFieldError, setPaymentFieldError] = useState<string | null>(null);

  const [taskForm, setTaskForm] = useState({
    section: 'Frontend' as ProjectSection,
    title: '',
    description: '',
    priority: 'Medium' as TaskPriority,
    dueDate: '',
    assignedTo: '',
  });

  const [editForm, setEditForm] = useState({
    section: 'Frontend' as ProjectSection,
    title: '',
    description: '',
    priority: 'Medium' as TaskPriority,
    dueDate: '',
    assignedTo: '',
  });

  const queryKey = ['projects', 'details', id] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => apiRequest<ProjectDetailsResponse>(`/projects/${id}`),
    enabled: Boolean(id),
  });

  const createTransactionMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/projects/${id}/transactions`, {
        method: 'POST',
        body: JSON.stringify({
          transactionType: paymentForm.transactionType,
          transactionDate: paymentForm.transactionDate,
          amount: Number(paymentForm.amount),
          paymentMode: paymentForm.paymentMode,
          referenceNumber: paymentForm.referenceNumber.trim(),
          description: paymentForm.description.trim(),
        }),
      }),
    onSuccess: () => {
      setAddPaymentOpen(false);
      setPaymentFieldError(null);
      setFeedback({
        type: 'success',
        message: `${paymentForm.transactionType} recorded cleanly.`,
      });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateTransactionMutation = useMutation({
    mutationFn: () => apiRequest(`/projects/${id}/transactions/${editingTransaction?.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...transactionForm, amount: Number(transactionForm.amount) }),
    }),
    onSuccess: () => { setEditingTransaction(null); void qc.invalidateQueries({ queryKey }); void qc.invalidateQueries({ queryKey: ['projects'] }); void qc.invalidateQueries({ queryKey: ['sales', 'shops'] }); },
  });
  const deleteTransactionMutation = useMutation({
    mutationFn: (transactionId: string) => apiRequest(`/projects/${id}/transactions/${transactionId}`, { method: 'DELETE' }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey }); void qc.invalidateQueries({ queryKey: ['projects'] }); void qc.invalidateQueries({ queryKey: ['sales', 'shops'] }); },
  });

  const eligibleDevelopersQuery = useQuery({
    queryKey: ['office', 'employees', 'developers'],
    queryFn: () =>
      apiRequest<{
        items: Array<{
          id: string;
          employeeCode: string;
          fullName: string;
          email: string;
          role: string;
        }>;
      }>('/office/employees/developers'),
    enabled: Boolean(isAdmin && assignTeamOpen),
  });

  const syncTeamMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/projects/${id}/developers`, {
        method: 'PUT',
        body: JSON.stringify({ developerIds: selectedTeamDevIds }),
      }),
    onSuccess: () => {
      setAssignTeamOpen(false);
      setFeedback({ type: 'success', message: 'Project team assignments updated.' });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const removeTeamMemberMutation = useMutation({
    mutationFn: (employeeId: string) =>
      apiRequest(`/projects/${id}/developers/${employeeId}`, { method: 'DELETE' }),
    onSuccess: () => {
      const removedName = removingDev?.fullName ?? 'Developer';
      setRemovingDev(null);
      setFeedback({
        type: 'success',
        message: `Removed ${removedName} from the project team (history preserved).`,
      });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/projects/${id}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          section: taskForm.section,
          title: taskForm.title,
          description: taskForm.description,
          priority: taskForm.priority,
          dueDate: taskForm.dueDate || null,
          assignedTo: taskForm.assignedTo || null,
        }),
      }),
    onSuccess: () => {
      setAddTaskOpen(false);
      setActiveSection(taskForm.section);
      setTaskForm({
        section: taskForm.section,
        title: '',
        description: '',
        priority: 'Medium',
        dueDate: '',
        assignedTo: '',
      });
      setFeedback({ type: 'success', message: 'Task created successfully.' });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const editTaskMutation = useMutation({
    mutationFn: () => {
      if (!editingTask) throw new Error('No task selected');
      return apiRequest(`/projects/${id}/tasks/${editingTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          section: editForm.section,
          title: editForm.title,
          description: editForm.description,
          priority: editForm.priority,
          dueDate: editForm.dueDate || null,
          assignedTo: editForm.assignedTo || null,
        }),
      });
    },
    onSuccess: () => {
      setEditingTask(null);
      setFeedback({ type: 'success', message: 'Task updated successfully.' });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) =>
      apiRequest(`/projects/${id}/tasks/${taskId}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeletingTask(null);
      setFeedback({ type: 'success', message: 'Task deleted while preserving project history.' });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const projectActionMutation = useMutation({
    mutationFn: (_action: 'complete') =>
      apiRequest(`/projects/${id}/${_action}`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['sales', 'history'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/projects/history');
    },
  });

  const handleInlineTaskStatus = async (task: ProjectTaskItem, nextStatus: 'In Process' | 'Completed') => {
    if (!task.assignedTo || task.status === 'Public') {
      return;
    }
    setFeedback(null);
    const prev = qc.getQueryData<ProjectDetailsResponse>(queryKey);
    setUpdatingTaskId(task.id);
    if (prev) {
      qc.setQueryData<ProjectDetailsResponse>(queryKey, {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status: nextStatus,
              }
            : t
        ),
      });
    }
    try {
      await apiRequest(`/projects/${id}/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ type: 'success', message: `Task "${task.title}" moved to ${nextStatus}.` });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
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

  const handleBookTask = async (task: ProjectTaskItem) => {
    setFeedback(null);
    setBookingTaskId(task.id);
    try {
      await apiRequest(`/projects/${id}/tasks/${task.id}/book`, { method: 'POST' });
      setFeedback({
        type: 'success',
        message: `Task "${task.title}" booked! It is now assigned to you and In Process.`,
      });
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['projects', 'my-tasks'] });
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

  const openAddTask = () => {
    createTaskMutation.reset();
    setTaskFieldErrors({});
    setTaskForm((prev) => ({ ...prev, section: activeSection }));
    setAddTaskOpen(true);
  };

  const openEditTask = (task: ProjectTaskItem) => {
    editTaskMutation.reset();
    setTaskFieldErrors({});
    setEditingTask(task);
    setEditForm({
      section: task.section,
      title: task.title,
      description: task.description ?? '',
      priority: task.priority ?? 'Medium',
      dueDate: task.dueDate ?? '',
      assignedTo: task.assignedTo ?? '',
    });
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (taskForm.title.trim().length < 2) {
      setTaskFieldErrors({ title: 'Task Title must be at least 2 characters' });
      return;
    }
    setTaskFieldErrors({});
    createTaskMutation.mutate();
  };

  const handleEditTask = (e: FormEvent) => {
    e.preventDefault();
    if (editForm.title.trim().length < 2) {
      setTaskFieldErrors({ title: 'Task Title must be at least 2 characters' });
      return;
    }
    setTaskFieldErrors({});
    editTaskMutation.mutate();
  };

  const openAddPayment = () => {
    createTransactionMutation.reset();
    setPaymentFieldError(null);
    setPaymentForm({
      transactionType: 'Payment',
      transactionDate: todayIso(),
      amount: '',
      paymentMode: 'Bank Transfer',
      referenceNumber: '',
      description: '',
    });
    setAddPaymentOpen(true);
  };

  const handleCreateTransaction = (e: FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const amt = Number(paymentForm.amount);
    const unpaid = data.project.unpaidAmount ?? 0;
    const paid = data.project.paidAmount ?? 0;

    if (paymentForm.amount.trim() === '' || Number.isNaN(amt) || amt <= 0) {
      setPaymentFieldError('Amount must be greater than ₹0');
      return;
    }
    if (paymentForm.transactionType === 'Payment' && amt > unpaid) {
      setPaymentFieldError(
        `Payment amount cannot exceed unpaid balance (${formatCurrencyINR(unpaid)})`
      );
      return;
    }
    if (paymentForm.transactionType === 'Deduction' && amt > paid) {
      setPaymentFieldError(
        `Deduction amount cannot exceed paid amount (${formatCurrencyINR(paid)})`
      );
      return;
    }
    setPaymentFieldError(null);
    createTransactionMutation.mutate();
  };

  const openAssignTeamModal = () => {
    syncTeamMutation.reset();
    setSelectedTeamDevIds((data?.developers ?? []).map((d) => d.employeeId));
    setAssignTeamOpen(true);
  };

  const toggleTeamMemberSelection = (empId: string) => {
    setSelectedTeamDevIds((prev) =>
      prev.includes(empId) ? prev.filter((x) => x !== empId) : [...prev, empId]
    );
  };

  const activeSectionTasks = (data?.tasks ?? []).filter((t) => t.section === activeSection);
  const isActiveProject = data?.project.status === 'On Development';

  return (
    <AppShell breadcrumbs={['Project Management', data?.project.name ?? 'Details']}>
      {isLoading && <LoadingSkeleton rows={6} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <>
          <Card className="p-xl flex flex-col gap-lg">
            <div className="flex flex-wrap items-start justify-between gap-lg">
              <div className="flex flex-col gap-xs">
                <div className="flex items-center gap-sm">
                  <h1 className="font-headline text-headline-lg">{data.project.name}</h1>
                  <Badge variant="project">{data.project.status}</Badge>
                </div>
                <p className="font-body text-body-md text-light-on-surface-secondary">
                  Client: {data.project.clientName} • Start: {formatDate(data.project.startDate)} •
                  Est. End: {formatDate(data.project.estimatedEndDate)}
                </p>
              </div>
              {isAdmin && isActiveProject && (
                <div className="flex flex-wrap items-center gap-sm">
                  <Button
                    className="bg-success-text hover:opacity-90"
                    onClick={() => projectActionMutation.mutate('complete')}
                  >
                    Mark Project Completed
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-lg items-center pt-md border-t border-light-border">
              <div className="md:col-span-7 flex flex-col gap-xs">
                <div className="flex justify-between text-label-md">
                  <span>Overall Task Progress (Manual Admin completion required)</span>
                  <span className="text-project-accent tabular-nums">
                    {data.stats.progress}% ({data.stats.completed} / {data.stats.total} Tasks)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-light-elevated dark:bg-dark-elevated overflow-hidden">
                  <div
                    className="h-full bg-project-accent rounded-full"
                    style={{ width: `${data.stats.progress}%` }}
                  />
                </div>
              </div>
              <div className="md:col-span-5 flex flex-wrap items-center justify-end gap-sm">
                <Badge variant="info">Public: {data.stats.public}</Badge>
                <Badge variant="project">In Process: {data.stats.inProcess}</Badge>
                <Badge variant="success">Completed: {data.stats.completed}</Badge>
              </div>
            </div>

            {isAdmin && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-md pt-md border-t border-light-border">
                <div className="p-md rounded bg-light-surface dark:bg-dark-surface border border-light-border">
                  <span className="text-label-sm text-light-on-surface-secondary block">Original Estimated Amount</span>
                  <span className="font-headline text-body-lg font-semibold tabular-nums">{formatCurrencyINR(data.project.baseProjectAmount ?? data.project.projectAmount ?? 0)}</span>
                </div>
                <div className="p-md rounded bg-light-surface dark:bg-dark-surface border border-light-border">
                  <span className="text-label-sm text-light-on-surface-secondary block">Extra Project Amount</span>
                  <span className="font-headline text-body-lg font-semibold tabular-nums">{formatCurrencyINR(data.project.extraProjectAmount ?? 0)}</span>
                </div>
                <div className="p-md rounded bg-light-surface dark:bg-dark-surface border border-light-border">
                  <span className="text-label-sm text-light-on-surface-secondary block">
                    Total Project Amount
                  </span>
                  <span className="font-headline text-body-lg font-semibold tabular-nums">
                    {formatCurrencyINR(data.project.projectAmount ?? 0)}
                  </span>
                </div>
                <div className="p-md rounded bg-light-surface dark:bg-dark-surface border border-light-border">
                  <span className="text-label-sm text-light-on-surface-secondary block">
                    Paid Amount
                  </span>
                  <span className="font-headline text-body-lg font-semibold tabular-nums text-success-text">
                    {formatCurrencyINR(data.project.paidAmount ?? 0)}
                  </span>
                </div>
                <div className="p-md rounded bg-light-surface dark:bg-dark-surface border border-light-border">
                  <span className="text-label-sm text-light-on-surface-secondary block">
                    Unpaid Amount
                  </span>
                  <span className="font-headline text-body-lg font-semibold tabular-nums text-danger-text">
                    {formatCurrencyINR(data.project.unpaidAmount ?? 0)}
                  </span>
                </div>
                <div className="p-md rounded bg-light-surface dark:bg-dark-surface border border-light-border flex flex-col justify-between items-start">
                  <span className="text-label-sm text-light-on-surface-secondary block">
                    Payment Status
                  </span>
                  <Badge variant={getPaymentStatusVariant(data.project.paymentStatus ?? 'Unpaid')}>
                    {data.project.paymentStatus ?? 'Unpaid'}
                  </Badge>
                </div>
              </div>
            )}
          </Card>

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

          <div className="border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-md">
            <div className="flex items-center gap-lg overflow-x-auto">
              {(
                [
                  ['overview', 'Overview'],
                  ['tasks', 'Tasks (4 Fixed Sections)'],
                  ['team', `Team (${data.developers.length} Developers)`],
                  ['history', 'History'],
                  ...(isAdmin
                    ? ([
                        ['transactions', `Transactions (${(data.transactions ?? []).length})`],
                      ] as const)
                    : []),
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`pb-md font-label text-label-lg whitespace-nowrap ${
                    tab === k
                      ? 'text-project-accent border-b-2 border-project-accent'
                      : 'text-light-on-surface-secondary hover:text-light-on-surface'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {isAdmin && isActiveProject && (
              <Button
                variant="project"
                icon="add"
                className="mb-sm px-md py-xs text-label-md"
                onClick={openAddTask}
              >
                Add Task
              </Button>
            )}
          </div>

          {tab === 'overview' && (
            <Card className="p-xl flex flex-col gap-md">
              <h2 className="font-headline text-headline-md">Project Scope &amp; Details</h2>
              <p className="text-body-md text-light-on-surface-secondary">
                {data.project.description || 'No project description provided.'}
              </p>
            </Card>
          )}

          {tab === 'tasks' && (
            <div className="flex flex-col gap-lg">
              {/* Four Fixed Task Section Tabs — always visible */}
              <div
                role="tablist"
                aria-label="Project task sections"
                className="flex flex-wrap items-center gap-sm bg-light-card dark:bg-dark-card p-sm rounded-lg border border-light-border dark:border-dark-border"
              >
                {PROJECT_SECTIONS.map((section) => {
                  const sectionCount = data.tasks.filter((t) => t.section === section).length;
                  const selected = activeSection === section;
                  return (
                    <button
                      key={section}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveSection(section)}
                      className={`inline-flex items-center gap-xs px-md py-sm rounded-md font-label text-label-md transition-colors ${
                        selected
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'text-light-on-surface-secondary dark:text-dark-on-surface-secondary hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:hover:bg-dark-elevated'
                      }`}
                    >
                      <span>{section}</span>
                      <span
                        className={`px-xs py-[1px] rounded-full text-[11px] tabular-nums ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-light-elevated dark:bg-dark-elevated text-light-on-surface-secondary'
                        }`}
                      >
                        {sectionCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Clean Responsive Task Table for Selected Section */}
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <SerialNumberTable className="w-full text-left border-collapse ls-table">
                    <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border dark:border-dark-border">
                      <tr>
                        <th className="px-lg py-md text-label-md">Task Name</th>
                        <th className="px-lg py-md text-label-md">Description</th>
                        <th className="px-lg py-md text-label-md">Priority</th>
                        <th className="px-lg py-md text-label-md">Assigned Developer</th>
                        <th className="px-lg py-md text-label-md">Task Status</th>
                        <th className="px-lg py-md text-label-md">Due Date</th>
                        <th className="px-lg py-md text-label-md text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-border dark:divide-dark-border">
                      {paginateItems(activeSectionTasks, taskPage).items.map((task) => {
                        const isPublicUnclaimed = !task.assignedTo || task.status === 'Public';
                        const isMyTask = Boolean(
                          user?.employeeId && task.assignedTo === user.employeeId
                        );
                        const canUpdateWorkflowStatus =
                          !isPublicUnclaimed && isActiveProject && (isAdmin || (isDeveloper && isMyTask));

                        return (
                          <tr key={task.id} className="hover:bg-light-elevated/60 dark:hover:bg-dark-elevated/60">
                            <td className="px-lg py-md font-medium">{task.title}</td>
                            <td className="px-lg py-md text-light-on-surface-secondary max-w-xs">
                              {task.description || '—'}
                            </td>
                            <td className="px-lg py-md">
                              <Badge variant={PRIORITY_BADGE_VARIANT[task.priority ?? 'Medium']}>
                                {task.priority ?? 'Medium'}
                              </Badge>
                            </td>
                            <td className="px-lg py-md">
                              {task.assignedToName ? (
                                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                                  {task.assignedToName}
                                </span>
                              ) : (
                                <Badge variant="info">Public</Badge>
                              )}
                            </td>
                            <td className="px-lg py-md">
                              {isPublicUnclaimed ? (
                                <Badge variant="info">Public</Badge>
                              ) : canUpdateWorkflowStatus ? (
                                <StatusDropdown<'In Process' | 'Completed'>
                                  ariaLabel={`Change status for ${task.title}`}
                                  value={task.status === 'Completed' ? 'Completed' : 'In Process'}
                                  options={['In Process', 'Completed']}
                                  loading={updatingTaskId === task.id}
                                  onChange={(nextStatus) =>
                                    void handleInlineTaskStatus(task, nextStatus)
                                  }
                                />
                              ) : (
                                <Badge
                                  variant={task.status === 'Completed' ? 'success' : 'project'}
                                >
                                  {task.status}
                                </Badge>
                              )}
                            </td>
                            <td className="px-lg py-md tabular-nums whitespace-nowrap">
                              {task.dueDate ? formatDate(task.dueDate) : '—'}
                            </td>
                            <td className="px-lg py-md text-right">
                              <div className="inline-flex items-center justify-end gap-sm whitespace-nowrap">
                                {isDeveloper && isActiveProject && isPublicUnclaimed && (
                                  <Button
                                    variant="project"
                                    icon="bookmark_add"
                                    loading={bookingTaskId === task.id}
                                    onClick={() => void handleBookTask(task)}
                                    className="px-sm py-xs text-label-sm"
                                  >
                                    Book Task
                                  </Button>
                                )}
                                {isAdmin && isActiveProject && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditTask(task)}
                                      className="text-light-primary hover:underline font-label text-label-sm inline-flex items-center gap-xs"
                                    >
                                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                        edit
                                      </span>
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeletingTask(task)}
                                      className="text-danger-text hover:underline font-label text-label-sm inline-flex items-center gap-xs"
                                    >
                                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                        delete
                                      </span>
                                      Delete
                                    </button>
                                  </>
                                )}
                                {!isAdmin && !(isDeveloper && isActiveProject && isPublicUnclaimed) && (
                                  <span className="text-light-on-surface-secondary">—</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {activeSectionTasks.length === 0 && (
                        <tr>
                          <td colSpan={7} className="p-xl">
                            <EmptyState
                              icon="assignment"
                              title={`No tasks in ${activeSection}`}
                              description={`There are no tasks listed under the ${activeSection} section yet.`}
                            />
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </SerialNumberTable>
                </div>
                <PaginationBar
                  page={taskPage}
                  totalRecords={activeSectionTasks.length}
                  onPageChange={setTaskPage}
                  itemLabel="tasks"
                />
              </Card>
            </div>
          )}

          {tab === 'team' && (
            <Card className="overflow-hidden">
              <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-md">
                <div>
                  <h2 className="font-headline text-headline-md">Assigned Project Team</h2>
                  <p className="text-body-sm text-light-on-surface-secondary">
                    {isAdmin
                      ? 'Assign or remove active developers on this project.'
                      : 'Developers currently assigned to this project.'}
                  </p>
                </div>
                {isAdmin && (
                  <Button
                    variant="project"
                    icon="person_add"
                    onClick={openAssignTeamModal}
                  >
                    Assign Employee
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto">
                <SerialNumberTable className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Employee ID</th>
                      <th className="px-lg py-md text-label-md">Developer Name</th>
                      <th className="px-lg py-md text-label-md">Role</th>
                      <th className="px-lg py-md text-label-md">Work Email</th>
                      {isAdmin && <th className="px-lg py-md text-label-md text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginateItems(data.developers, teamPage).items.map((dev) => (
                      <tr key={dev.employeeId}>
                        <td className="px-lg py-md font-mono">{dev.employeeCode}</td>
                        <td className="px-lg py-md font-medium">{dev.fullName}</td>
                        <td className="px-lg py-md">
                          <Badge variant="project">
                            {(dev.role ?? 'DEVELOPER').replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-lg py-md text-light-on-surface-secondary">{dev.email}</td>
                        {isAdmin && (
                          <td className="px-lg py-md text-right">
                            <button
                              type="button"
                              onClick={() => {
                                removeTeamMemberMutation.reset();
                                setRemovingDev({
                                  employeeId: dev.employeeId,
                                  fullName: dev.fullName,
                                });
                              }}
                              className="text-danger-text hover:underline font-label text-label-sm"
                            >
                              Remove
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                    {data.developers.length === 0 && (
                      <tr>
                        <td
                          colSpan={isAdmin ? 5 : 4}
                          className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                        >
                          No developers currently assigned to this project.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
              </div>
              <PaginationBar
                page={teamPage}
                totalRecords={data.developers.length}
                onPageChange={setTeamPage}
                itemLabel="developers"
              />
            </Card>
          )}

          {tab === 'history' && (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <SerialNumberTable className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Event</th>
                      <th className="px-lg py-md text-label-md">Actor</th>
                      <th className="px-lg py-md text-label-md">Date</th>
                      <th className="px-lg py-md text-label-md">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginateItems(data.history, historyPage).items.map((h) => (
                      <tr key={h.id}>
                        <td className="px-lg py-md">{h.description}</td>
                        <td className="px-lg py-md">{h.actorName ?? 'Admin'}</td>
                        <td className="px-lg py-md tabular-nums">{formatDate(h.createdAt)}</td>
                        <td className="px-lg py-md">
                          <Badge variant="project">{h.statusLabel}</Badge>
                        </td>
                      </tr>
                    ))}
                    {data.history.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                        >
                          No history entries recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
              </div>
              <PaginationBar
                page={historyPage}
                totalRecords={data.history.length}
                onPageChange={setHistoryPage}
                itemLabel="history events"
              />
            </Card>
          )}

          {tab === 'transactions' && isAdmin && (
            <Card className="overflow-hidden">
              <div className="p-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-md">
                <div>
                  <h2 className="font-headline text-headline-sm">Project Payment Transactions</h2>
                    <p className="text-body-sm text-light-on-surface-secondary">
                    Client payments and historical payment adjustments. Project estimates are shown in the financial summary.
                  </p>
                </div>
                {data.project.status !== 'Cancelled' && (
                  <Button variant="project" icon="payments" onClick={openAddPayment}>
                    Add Payment
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto">
                <SerialNumberTable className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Transaction Date</th>
                      <th className="px-lg py-md text-label-md">Transaction Type</th>
                      <th className="px-lg py-md text-label-md">Description</th>
                      <th className="px-lg py-md text-label-md text-right">Amount</th>
                      <th className="px-lg py-md text-label-md">Payment Mode</th>
                      <th className="px-lg py-md text-label-md">Reference Number</th>
                      <th className="px-lg py-md text-label-md">Added By</th>
                      <th className="px-lg py-md text-label-md text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginateItems(data.transactions ?? [], txPage).items.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-lg py-md tabular-nums whitespace-nowrap">
                          {formatDate(tx.transactionDate)}
                        </td>
                        <td className="px-lg py-md">
                          <Badge variant={getTransactionTypeVariant(tx.transactionType)}>
                            {tx.transactionType}
                          </Badge>
                        </td>
                        <td className="px-lg py-md text-body-sm">
                          {tx.description || '—'}
                        </td>
                        <td className="px-lg py-md text-right font-medium tabular-nums whitespace-nowrap">
                          {formatCurrencyINR(tx.amount)}
                        </td>
                        <td className="px-lg py-md text-body-sm">{tx.paymentMode || '—'}</td>
                        <td className="px-lg py-md text-body-sm tabular-nums">
                          {tx.referenceNumber || '—'}
                        </td>
                        <td className="px-lg py-md text-body-sm">{tx.addedByName || 'Admin'}</td>
                        <td className="px-lg py-md text-right whitespace-nowrap">
                          <button type="button" className="text-project-accent hover:underline mr-sm" onClick={() => { setEditingTransaction(tx); setTransactionForm({ transactionDate: tx.transactionDate, amount: String(tx.amount), paymentMode: tx.paymentMode, referenceNumber: tx.referenceNumber, description: tx.description }); }}>Edit</button>
                          <button type="button" className="text-danger-text hover:underline" onClick={() => { if (window.confirm('Delete this transaction? The project paid amount will be recalculated.')) deleteTransactionMutation.mutate(tx.id); }}>Delete</button>
                        </td>
                      </tr>
                    ))}
                    {(data.transactions ?? []).length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                        >
                          No transactions recorded yet. Click Add Payment to record a payment.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
              </div>
              <PaginationBar
                page={txPage}
                totalRecords={(data.transactions ?? []).length}
                onPageChange={setTxPage}
                itemLabel="transactions"
              />
            </Card>
          )}

          <Modal open={Boolean(editingTransaction)} onClose={() => setEditingTransaction(null)} title="Edit Project Transaction" maxWidth="max-w-md">
            <form className="flex flex-col gap-md" onSubmit={(event) => { event.preventDefault(); updateTransactionMutation.mutate(); }}>
              <InputField label="Payment Date" type="date" value={transactionForm.transactionDate} onChange={(event) => setTransactionForm({ ...transactionForm, transactionDate: event.target.value })} required />
              <InputField label="Amount (INR)" type="number" min="0.01" step="0.01" value={transactionForm.amount} onChange={(event) => setTransactionForm({ ...transactionForm, amount: event.target.value })} required />
              {['Cheque', 'Card', 'Adjustment'].includes(transactionForm.paymentMode) ? (
                <div className="flex flex-col gap-xs"><span className="font-label text-label-md">Historical Payment Mode</span><span className="text-body-md">{transactionForm.paymentMode}</span></div>
              ) : (
                <SelectField label="Payment Mode" value={transactionForm.paymentMode} onChange={(event) => setTransactionForm({ ...transactionForm, paymentMode: event.target.value })}>
                  {['Bank Transfer', 'UPI', 'Cash'].map((mode) => <option key={mode}>{mode}</option>)}
                </SelectField>
              )}
              <InputField label="Reference Number" value={transactionForm.referenceNumber} onChange={(event) => setTransactionForm({ ...transactionForm, referenceNumber: event.target.value })} />
              <TextareaField label="Description" value={transactionForm.description} onChange={(event) => setTransactionForm({ ...transactionForm, description: event.target.value })} rows={2} />
              {updateTransactionMutation.error && <ErrorBanner message={updateTransactionMutation.error.message} />}
              <div className="flex justify-end gap-sm"><Button variant="secondary" onClick={() => setEditingTransaction(null)}>Cancel</Button><Button type="submit" variant="project" loading={updateTransactionMutation.isPending}>Save Changes</Button></div>
            </form>
          </Modal>

          {/* Add Project Payment / Deduction Modal (Admin only) */}
          <Modal
            open={addPaymentOpen}
            onClose={() => setAddPaymentOpen(false)}
            title="Add Project Payment"
            maxWidth="max-w-md"
          >
            <form className="flex flex-col gap-md" onSubmit={handleCreateTransaction} noValidate>
              <div className="grid grid-cols-2 gap-md">
                <InputField
                  label="Transaction Date"
                  name="transactionDate"
                  type="date"
                  value={paymentForm.transactionDate}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, transactionDate: e.target.value })
                  }
                  required
                />
                <InputField
                  label="Amount (INR)"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentForm.amount}
                  error={paymentFieldError ?? undefined}
                  onChange={(e) => {
                    setPaymentForm({ ...paymentForm, amount: e.target.value });
                    if (paymentFieldError) setPaymentFieldError(null);
                  }}
                  hint={`Unpaid balance: ${formatCurrencyINR(data.project.unpaidAmount ?? 0)}`}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-md">
                <SelectField
                  label="Payment Mode"
                  value={paymentForm.paymentMode}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentMode: e.target.value })}
                >
                  {['Bank Transfer', 'UPI', 'Cash'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </SelectField>
                <InputField
                  label="Reference Number (Optional)"
                  name="referenceNumber"
                  value={paymentForm.referenceNumber}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, referenceNumber: e.target.value })
                  }
                  placeholder="UTR / Receipt Reference #"
                />
              </div>
              <TextareaField
                label="Description / Note (Optional)"
                rows={2}
                value={paymentForm.description}
                onChange={(e) => setPaymentForm({ ...paymentForm, description: e.target.value })}
                placeholder="Installment note or deduction reason"
              />
              {paymentForm.amount.trim() !== '' && (
                <div className="p-md rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex justify-between text-body-sm tabular-nums">
                  <span>
                    Updated Paid:{' '}
                    <strong>
                      {formatCurrencyINR(
                        paymentForm.transactionType === 'Payment'
                          ? (data.project.paidAmount ?? 0) + (Number(paymentForm.amount) || 0)
                          : Math.max(
                              0,
                              (data.project.paidAmount ?? 0) - (Number(paymentForm.amount) || 0)
                            )
                      )}
                    </strong>
                  </span>
                  <span>
                    Updated Unpaid:{' '}
                    <strong>
                      {formatCurrencyINR(
                        Math.max(
                          0,
                          (data.project.projectAmount ?? 0) -
                            (paymentForm.transactionType === 'Payment'
                              ? (data.project.paidAmount ?? 0) + (Number(paymentForm.amount) || 0)
                              : Math.max(
                                  0,
                                  (data.project.paidAmount ?? 0) - (Number(paymentForm.amount) || 0)
                                ))
                        )
                      )}
                    </strong>
                  </span>
                </div>
              )}
              {createTransactionMutation.error && (
                <ErrorBanner message={createTransactionMutation.error.message} />
              )}
              <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
                <Button variant="secondary" onClick={() => setAddPaymentOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="project"
                  loading={createTransactionMutation.isPending}
                >
                  Save Payment
                </Button>
              </div>
            </form>
          </Modal>

          {/* Create Task Modal */}
          <Modal
            open={addTaskOpen}
            onClose={() => setAddTaskOpen(false)}
            title="Add Project Task"
            maxWidth="max-w-md"
          >
            <form className="flex flex-col gap-md" onSubmit={handleAddTask} noValidate>
              <SelectField
                label="Fixed Section"
                value={taskForm.section}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, section: e.target.value as ProjectSection })
                }
              >
                {PROJECT_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </SelectField>
              <InputField
                label="Task Title"
                name="title"
                value={taskForm.title}
                error={taskFieldErrors.title}
                onChange={(e) => {
                  setTaskForm({ ...taskForm, title: e.target.value });
                  if (taskFieldErrors.title) setTaskFieldErrors({});
                }}
                required
              />
              <TextareaField
                label="Description"
                rows={3}
                value={taskForm.description}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-md">
                <SelectField
                  label="Priority"
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
                  }
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </SelectField>
                <InputField
                  label="Due Date"
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                />
              </div>
              <SelectField
                label="Assign Developer"
                value={taskForm.assignedTo}
                onChange={(e) => setTaskForm({ ...taskForm, assignedTo: e.target.value })}
              >
                <option value="">Unassigned (Public)</option>
                {data.developers.map((dev) => (
                  <option key={dev.employeeId} value={dev.employeeId}>
                    {dev.fullName}
                  </option>
                ))}
              </SelectField>
              {createTaskMutation.error && (
                <ErrorBanner message={createTaskMutation.error.message} />
              )}
              <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
                <Button variant="secondary" onClick={() => setAddTaskOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="project" loading={createTaskMutation.isPending}>
                  Create Task
                </Button>
              </div>
            </form>
          </Modal>

          {/* Edit Task Modal (Admin only) */}
          <Modal
            open={Boolean(editingTask)}
            onClose={() => setEditingTask(null)}
            title="Edit Project Task"
            maxWidth="max-w-md"
          >
            <form className="flex flex-col gap-md" onSubmit={handleEditTask} noValidate>
              <SelectField
                label="Fixed Section"
                value={editForm.section}
                onChange={(e) =>
                  setEditForm({ ...editForm, section: e.target.value as ProjectSection })
                }
              >
                {PROJECT_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </SelectField>
              <InputField
                label="Task Title"
                name="title"
                value={editForm.title}
                error={taskFieldErrors.title}
                onChange={(e) => {
                  setEditForm({ ...editForm, title: e.target.value });
                  if (taskFieldErrors.title) setTaskFieldErrors({});
                }}
                required
              />
              <TextareaField
                label="Description"
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-md">
                <SelectField
                  label="Priority"
                  value={editForm.priority}
                  onChange={(e) =>
                    setEditForm({ ...editForm, priority: e.target.value as TaskPriority })
                  }
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </SelectField>
                <InputField
                  label="Due Date"
                  type="date"
                  value={editForm.dueDate}
                  onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                />
              </div>
              <SelectField
                label="Assign Developer"
                value={editForm.assignedTo}
                onChange={(e) => setEditForm({ ...editForm, assignedTo: e.target.value })}
              >
                <option value="">Unassigned (Public)</option>
                {data.developers.map((dev) => (
                  <option key={dev.employeeId} value={dev.employeeId}>
                    {dev.fullName}
                  </option>
                ))}
              </SelectField>
              {editTaskMutation.error && <ErrorBanner message={editTaskMutation.error.message} />}
              <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
                <Button variant="secondary" onClick={() => setEditingTask(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="project" loading={editTaskMutation.isPending}>
                  Save Changes
                </Button>
              </div>
            </form>
          </Modal>

          {/* Delete Task Confirmation Modal */}
          <Modal
            open={Boolean(deletingTask)}
            onClose={() => setDeletingTask(null)}
            title="Confirm Task Deletion"
            maxWidth="max-w-sm"
            footer={
              deletingTask && (
                <>
                  <Button variant="secondary" onClick={() => setDeletingTask(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="secondary"
                    className="bg-danger text-white border-danger hover:opacity-90"
                    loading={deleteTaskMutation.isPending}
                    onClick={() => deleteTaskMutation.mutate(deletingTask.id)}
                  >
                    Delete Task
                  </Button>
                </>
              )
            }
          >
            {deletingTask && (
              <div className="flex flex-col gap-sm">
                <p className="text-body-md">
                  Delete task <strong>&ldquo;{deletingTask.title}&rdquo;</strong> from{' '}
                  <strong>{deletingTask.section}</strong>?
                </p>
                <p className="text-body-sm text-light-on-surface-secondary">
                  Only this task will be removed. The project and its activity history remain intact.
                </p>
                {deleteTaskMutation.error && (
                  <ErrorBanner message={deleteTaskMutation.error.message} />
                )}
              </div>
            )}
          </Modal>

          {/* Assign Team Members Modal (Admin only) */}
          <Modal
            open={assignTeamOpen}
            onClose={() => setAssignTeamOpen(false)}
            title="Assign Project Team Members"
            maxWidth="max-w-lg"
            footer={
              <>
                <Button variant="secondary" onClick={() => setAssignTeamOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="project"
                  loading={syncTeamMutation.isPending}
                  onClick={() => syncTeamMutation.mutate()}
                >
                  Save Team ({selectedTeamDevIds.length})
                </Button>
              </>
            }
          >
            <div className="flex flex-col gap-md">
              <p className="text-body-sm text-light-on-surface-secondary">
                Select one or more active developers to assign to this project.
              </p>
              {eligibleDevelopersQuery.isLoading ? (
                <LoadingSkeleton rows={3} />
              ) : (
                <div className="border border-light-border dark:border-dark-border rounded divide-y divide-light-border max-h-64 overflow-y-auto">
                  {(eligibleDevelopersQuery.data?.items ?? []).map((dev) => {
                    const checked = selectedTeamDevIds.includes(dev.id);
                    return (
                      <label
                        key={dev.id}
                        className="flex items-center gap-md p-md hover:bg-light-elevated cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTeamMemberSelection(dev.id)}
                          className="rounded border-light-border text-project-accent focus:ring-project-accent"
                        />
                        <div className="flex flex-col flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-sm">
                            <span className="font-medium text-body-md truncate">
                              {dev.fullName}
                            </span>
                            <Badge variant="project">{dev.role.replace('_', ' ')}</Badge>
                          </div>
                          <span className="text-body-sm text-light-on-surface-secondary truncate">
                            {dev.employeeCode} • {dev.email}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                  {(eligibleDevelopersQuery.data?.items ?? []).length === 0 && (
                    <p className="p-md text-body-sm text-light-on-surface-secondary">
                      No eligible active developers found.
                    </p>
                  )}
                </div>
              )}
              {syncTeamMutation.error && <ErrorBanner message={syncTeamMutation.error.message} />}
            </div>
          </Modal>

          {/* Confirm Remove Team Member Modal (Admin only) */}
          <Modal
            open={Boolean(removingDev)}
            onClose={() => setRemovingDev(null)}
            title="Remove Team Member"
            maxWidth="max-w-sm"
            footer={
              removingDev && (
                <>
                  <Button variant="secondary" onClick={() => setRemovingDev(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="secondary"
                    className="bg-danger text-white border-danger hover:opacity-90"
                    loading={removeTeamMemberMutation.isPending}
                    onClick={() => removeTeamMemberMutation.mutate(removingDev.employeeId)}
                  >
                    Remove Member
                  </Button>
                </>
              )
            }
          >
            {removingDev && (
              <div className="flex flex-col gap-sm">
                <p className="text-body-md">
                  Remove <strong>{removingDev.fullName}</strong> from this project?
                </p>
                <p className="text-body-sm text-light-on-surface-secondary">
                  Their employee account and historical project/task logs are preserved. Any
                  unfinished tasks assigned to them in this project will return to Public.
                </p>
                {removeTeamMemberMutation.error && (
                  <ErrorBanner message={removeTeamMemberMutation.error.message} />
                )}
              </div>
            )}
          </Modal>
        </>
      )}
    </AppShell>
  );
}
