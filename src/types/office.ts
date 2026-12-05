import type { Role } from './auth';

export interface EmployeeItem {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dob: string | null;
  address: string;
  role: Role;
  joinedDate: string;
  baseSalary: string | null;
  territory: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
}

export interface AttendanceRow {
  id: string | null;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  role: Role;
  workDate: string;
  officeInTime: string | null;
  officeOutTime: string | null;
  status: 'Present' | 'Absent' | null;
  source: 'ADMIN_MANUAL' | 'LEAVE_SYNC' | null;
}

export interface LeaveRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  role: Role;
  leaveDate: string;
  submittedDate: string;
  reason: string;
  status: 'ACTIVE' | 'REVOKED';
  revokedAt: string | null;
}

export interface SalaryRecordRow {
  id: string | null;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  role: Role;
  month: number;
  year: number;
  baseSalary: number;
  paidAmount: number;
  currentMonthBalance: number;
  previousOpeningBalance?: number;
  previousPaidAmount?: number;
  previousBalance: number;
  carryForwardApplied?: boolean;
  canEditCurrent?: boolean;
  canEditPrevious?: boolean;
  status: 'Paid' | 'Unpaid' | 'Partial';
}

export interface SalaryPaymentHistoryItem {
  id: string;
  salaryRecordId: string;
  actionType: 'ADD' | 'DEDUCTION' | 'MANUAL' | string;
  previousAmount: string;
  amount: string;
  updatedAmount: string;
  note: string;
  recordedAt: string;
  updatedByEmail: string;
  updatedByName: string | null;
}

export interface PreviousBalanceTransactionItem {
  id: string;
  salaryRecordId: string;
  actionType: 'ADD' | 'DEDUCTION' | string;
  previousBalance: string;
  previousAdjustedAmount: string;
  adjustmentAmount: string;
  updatedAdjustedAmount: string;
  updatedBalance: string;
  note: string;
  recordedAt: string;
  updatedByEmail: string;
  updatedByName: string | null;
}
