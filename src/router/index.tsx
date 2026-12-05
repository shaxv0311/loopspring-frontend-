import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PersistentShellLayout } from '../components/layout/AppShell';
import { ProtectedRoute, RoleGuard, RoleHomeRedirect } from './Guards';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { ForceChangePasswordPage } from '../features/auth/pages/ForceChangePasswordPage';
import { AdminDashboardPage } from '../features/dashboard/pages/AdminDashboardPage';
import { SalesManagerDashboardPage } from '../features/dashboard/pages/SalesManagerDashboardPage';
import { SalesExecutiveDashboardPage } from '../features/dashboard/pages/SalesExecutiveDashboardPage';
import { DeveloperDashboardPage } from '../features/dashboard/pages/DeveloperDashboardPage';
import { EmployeeListPage } from '../features/office/pages/EmployeeListPage';
import { EmployeeProfilePage } from '../features/office/pages/EmployeeProfilePage';
import { AttendanceManagementPage } from '../features/office/pages/AttendanceManagementPage';
import { LeaveManagementPage } from '../features/office/pages/LeaveManagementPage';
import { SalaryManagementPage } from '../features/office/pages/SalaryManagementPage';
import { MyAttendancePage } from '../features/my-hr/pages/MyAttendancePage';
import { MyLeavePage } from '../features/my-hr/pages/MyLeavePage';
import { MySalaryPage } from '../features/my-hr/pages/MySalaryPage';
import { ShopProfilesPage } from '../features/sales/pages/ShopProfilesPage';
import { DailyAssignmentsPage } from '../features/sales/pages/DailyAssignmentsPage';
import { SalesExecutivesPage } from '../features/sales/pages/SalesExecutivesPage';
import { ExecutiveAddedShopsPage } from '../features/sales/pages/ExecutiveAddedShopsPage';
import { SalesHistoryPage } from '../features/sales/pages/SalesHistoryPage';
import { QuotationsPage } from '../features/sales/pages/QuotationsPage';
import {
  ExecutiveAssignmentsPage,
  ExecutiveSubmittedShopsPage,
  ExecutiveVisitHistoryPage,
} from '../features/sales/pages/SalesExecutiveViews';
import { OnHoldProjectsPage } from '../features/projects/pages/OnHoldProjectsPage';
import { ActiveProjectsPage } from '../features/projects/pages/ActiveProjectsPage';
import { ProjectDetailsPage } from '../features/projects/pages/ProjectDetailsPage';
import { ProjectHistoryPage } from '../features/projects/pages/ProjectHistoryPage';
import { DeveloperTasksPage } from '../features/projects/pages/DeveloperTasksPage';
import { ReportsPage } from '../features/reports/pages/ReportsPage';
import { SettingsPage } from '../features/settings/pages/SettingsPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute allowPasswordReset />}>
          <Route path="/force-change-password" element={<ForceChangePasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<RoleHomeRedirect />} />

          <Route element={<PersistentShellLayout />}>
            {/* ADMIN only */}
          <Route element={<RoleGuard allowedRoles={['ADMIN']} />}>
            <Route path="/dashboard/admin" element={<AdminDashboardPage />} />
            <Route path="/office/employees" element={<EmployeeListPage />} />
            <Route path="/office/employees/:id" element={<EmployeeProfilePage />} />
            <Route path="/office/attendance" element={<AttendanceManagementPage />} />
            <Route path="/office/leaves" element={<LeaveManagementPage />} />
            <Route path="/office/salaries" element={<SalaryManagementPage />} />
            <Route path="/projects/on-hold" element={<OnHoldProjectsPage />} />
            <Route path="/projects/history" element={<ProjectHistoryPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Route>

          {/* SALES_MANAGER & ADMIN */}
          <Route element={<RoleGuard allowedRoles={['ADMIN', 'SALES_MANAGER']} />}>
            <Route path="/dashboard/sales" element={<SalesManagerDashboardPage />} />
            <Route path="/sales/shops" element={<ShopProfilesPage />} />
            <Route path="/sales/assignments" element={<DailyAssignmentsPage />} />
            <Route path="/sales/executives" element={<SalesExecutivesPage />} />
            <Route path="/sales/executive-shops" element={<ExecutiveAddedShopsPage />} />
            <Route path="/sales/history" element={<SalesHistoryPage />} />
            <Route path="/sales/quotations" element={<QuotationsPage />} />
          </Route>

          {/* SALES_EXECUTIVE only */}
          <Route element={<RoleGuard allowedRoles={['SALES_EXECUTIVE']} />}>
            <Route path="/dashboard/sales-executive" element={<SalesExecutiveDashboardPage />} />
            <Route path="/sales/my-assignments" element={<ExecutiveAssignmentsPage />} />
            <Route path="/sales/carried-over" element={<ExecutiveAssignmentsPage carriedOnly />} />
            <Route
              path="/sales/submit-shop"
              element={<ExecutiveSubmittedShopsPage openModalOnMount />}
            />
            <Route path="/sales/my-submitted-shops" element={<ExecutiveSubmittedShopsPage />} />
            <Route path="/sales/visit-history" element={<ExecutiveVisitHistoryPage />} />
          </Route>

          {/* DEVELOPER & ADMIN */}
          <Route element={<RoleGuard allowedRoles={['ADMIN', 'DEVELOPER']} />}>
            <Route path="/projects/active" element={<ActiveProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectDetailsPage />} />
          </Route>

          <Route element={<RoleGuard allowedRoles={['DEVELOPER']} />}>
            <Route path="/dashboard/developer" element={<DeveloperDashboardPage />} />
            <Route path="/projects/my-tasks" element={<DeveloperTasksPage />} />
          </Route>

          {/* Non-Admin My HR (Own Records Only) */}
          <Route element={<RoleGuard allowedRoles={['SALES_MANAGER', 'SALES_EXECUTIVE', 'DEVELOPER']} />}>
            <Route path="/my/attendance" element={<MyAttendancePage />} />
            <Route path="/my/leaves" element={<MyLeavePage />} />
            <Route path="/my/salaries" element={<MySalaryPage />} />
          </Route>

            {/* Settings (All Authenticated Users) */}
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
