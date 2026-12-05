import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getRoleHomeRoute } from '../config/navigation';
import { useAuthStore } from '../stores/auth.store';
import type { Role } from '../types/auth';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';

export function ProtectedRoute({
  allowPasswordReset = false,
}: {
  allowPasswordReset?: boolean;
}) {
  const { accessToken, user, sessionExpiredReason } = useAuthStore();
  const location = useLocation();

  if (!accessToken || !user) {
    const query = sessionExpiredReason === 'expired' ? '?reason=expired' : '';
    return <Navigate to={`/login${query}`} state={{ from: location }} replace />;
  }

  if (user.mustChangePassword && !allowPasswordReset) {
    return <Navigate to="/force-change-password" replace />;
  }

  return <Outlet />;
}

export function RoleGuard({ allowedRoles }: { allowedRoles: Role[] }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;

  if (!allowedRoles.includes(user.role)) {
    return (
      <AppShell breadcrumbs={['Access Denied']}>
        <div className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-2xl max-w-lg mx-auto my-xl text-center flex flex-col items-center gap-lg">
          <div className="w-12 h-12 rounded-full bg-danger-light text-danger-text flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">gpp_bad</span>
          </div>
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg">403 — Access Denied</h1>
            <p className="font-body text-body-md text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
              Your role ({user.role.replace('_', ' ')}) is not authorized to view this module.
            </p>
          </div>
          <Button onClick={() => (window.location.href = getRoleHomeRoute(user.role))}>
            Return to My Dashboard
          </Button>
        </div>
      </AppShell>
    );
  }

  return <Outlet />;
}

export function RoleHomeRedirect() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getRoleHomeRoute(user.role)} replace />;
}
