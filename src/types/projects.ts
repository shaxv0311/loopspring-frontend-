export const PROJECT_STATUSES = [
  'On Hold',
  'On Development',
  'Completed',
  'Cancelled',
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_SECTIONS = [
  'Frontend',
  'Backend',
  'Designing',
  'Testing',
] as const;

export type ProjectSection = (typeof PROJECT_SECTIONS)[number];

export type TaskStatus = 'Public' | 'In Process' | 'Completed';

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const PROJECT_PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Fully Paid'] as const;
export type ProjectPaymentStatus = (typeof PROJECT_PAYMENT_STATUSES)[number];

export interface ProjectSummary {
  id: string;
  name: string;
  clientName: string;
  description: string;
  source: 'ADMIN' | 'SALES_MANAGER';
  sourceShopId: string | null;
  status: ProjectStatus;
  projectAmount: number;
  baseProjectAmount?: number;
  extraProjectAmount?: number;
  paidAmount: number;
  unpaidAmount: number;
  paymentStatus: ProjectPaymentStatus;
  startDate: string | null;
  estimatedEndDate: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  developers: Array<{ employeeId: string; fullName: string }>;
  taskStats: {
    total: number;
    public: number;
    inProcess: number;
    completed: number;
    progress: number;
  };
}

export interface ProjectTransactionItem {
  id: string;
  projectId: string;
  shopId: string | null;
  transactionDate: string;
  transactionType: string;
  description: string;
  amount: number;
  paymentMode: string;
  referenceNumber: string;
  addedBy: string;
  addedByName: string;
  createdAt: string;
}

export interface ProjectTaskItem {
  id: string;
  projectId: string;
  section: ProjectSection;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  status: TaskStatus;
  assignedTo: string | null;
  assignedToName: string | null;
  assignedAt: string | null;
  completedBy: string | null;
  completedAt: string | null;
  createdAt: string;
}
