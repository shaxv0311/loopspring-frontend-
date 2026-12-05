export type Role = 'ADMIN' | 'SALES_MANAGER' | 'SALES_EXECUTIVE' | 'DEVELOPER';

export interface AuthUser {
  id: string;
  employeeId: string | null;
  employeeCode: string;
  fullName: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  themePref: string;
  notificationsEnabled: boolean;
  phone?: string;
  lastLoginAt?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface PasswordResetRequestItem {
  id: string;
  requestedEmail: string;
  userId: string | null;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  employeeName: string | null;
  employeeCode: string | null;
  role: Role | null;
}
