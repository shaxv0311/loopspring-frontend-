import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest, getApiBaseUrl } from '../../../lib/api-client';
import { formatDate, getInitials } from '../../../lib/formatters';
import { getClientDeviceLabel } from '../../../lib/platform/env';
import { useAuthStore } from '../../../stores/auth.store';
import { useUiStore } from '../../../stores/ui.store';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/Input';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  isValidPhone,
  type FieldErrors,
} from '../../../lib/validation';
import type { PasswordResetRequestItem } from '../../../types/auth';

export function SettingsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user, updateUser, clearSession } = useAuthStore();
  const { theme, toggleTheme, apiBaseUrlOverride, setApiBaseUrlOverride } = useUiStore();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled ?? true
  );
  const [apiUrlInput, setApiUrlInput] = useState(apiBaseUrlOverride ?? getApiBaseUrl());
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [pwErrors, setPwErrors] = useState<FieldErrors>({});
  const [statusMsg, setStatusMsg] = useState('');
  const [issuedTempPassword, setIssuedTempPassword] = useState<{
    email: string;
    temp: string;
  } | null>(null);

  const isAdmin = user?.role === 'ADMIN';
  const [resetPage, setResetPage] = useState(1);

  const resetQueueQuery = useQuery({
    queryKey: ['admin', 'password-resets', resetPage],
    queryFn: () =>
      apiRequest<{
        items: PasswordResetRequestItem[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/admin/password-resets?page=${resetPage}&pageSize=${DEFAULT_PAGE_SIZE}`),
    enabled: isAdmin,
  });

  const profileMutation = useMutation({
    mutationFn: () =>
      apiRequest('/settings/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      }),
    onSuccess: () => {
      updateUser({ fullName, phone });
      setStatusMsg('Profile updated successfully.');
    },
  });

  const prefsMutation = useMutation({
    mutationFn: (nextNotif: boolean) =>
      apiRequest('/settings/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ themePref: theme, notificationsEnabled: nextNotif }),
      }),
    onSuccess: (_data, nextNotif) => {
      updateUser({ notificationsEnabled: nextNotif });
    },
  });

  const pwMutation = useMutation({
    mutationFn: () => {
      if (pwForm.next !== pwForm.confirm) {
        throw new Error('New password and confirmation do not match');
      }
      return apiRequest('/settings/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: pwForm.current,
          newPassword: pwForm.next,
        }),
      });
    },
    onSuccess: () => {
      setPwForm({ current: '', next: '', confirm: '' });
      setStatusMsg('Password updated successfully.');
    },
  });

  const resolveResetMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ requestedEmail: string; temporaryPassword: string }>(
        `/admin/password-resets/${id}/resolve`,
        { method: 'POST', body: JSON.stringify({}) }
      ),
    onSuccess: (res) => {
      setIssuedTempPassword({ email: res.requestedEmail, temp: res.temporaryPassword });
      void qc.invalidateQueries({ queryKey: ['admin', 'password-resets'] });
    },
  });

  const dismissResetMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/password-resets/${id}/dismiss`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'password-resets'] });
    },
  });

  const handleProfileSave = (e: FormEvent) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (fullName.trim().length < 2) errs.fullName = 'Full Name must be at least 2 characters';
    if (!isValidPhone(phone)) errs.phone = 'Enter a valid phone number (6–20 digits)';
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setProfileErrors({});
    profileMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setProfileErrors(parsed.fieldErrors);
      },
    });
  };

  const handlePasswordSave = (e: FormEvent) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (!pwForm.current) errs.currentPassword = 'Current password is required';
    if (pwForm.next.length < 8) errs.newPassword = 'New password must be at least 8 characters';
    if (pwForm.next !== pwForm.confirm) errs.confirmPassword = 'Passwords do not match';
    if (Object.keys(errs).length > 0) {
      setPwErrors(errs);
      return;
    }
    setPwErrors({});
    pwMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setPwErrors(parsed.fieldErrors);
      },
    });
  };

  if (!user) return null;

  return (
    <AppShell breadcrumbs={['Settings & Profile']}>
      <div className="flex flex-col gap-lg max-w-4xl">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">Settings &amp; User Profile</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Manage your LoopSpring account details, password, display theme, and platform
            preferences.
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-lg border border-success/30 bg-success-light px-lg py-md text-success-text font-body text-body-md">
            {statusMsg}
          </div>
        )}

        {/* Identity Card */}
        <Card className="p-xl flex flex-col sm:flex-row sm:items-center justify-between gap-lg">
          <div className="flex items-center gap-lg">
            <div className="w-16 h-16 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-headline-lg shrink-0">
              {getInitials(user.fullName)}
            </div>
            <div className="flex flex-col gap-xs">
              <div className="flex items-center gap-sm flex-wrap">
                <h2 className="font-headline text-headline-md">{user.fullName}</h2>
                <Badge variant="office">{user.role.replace('_', ' ')}</Badge>
              </div>
              <span className="text-body-md text-light-on-surface-secondary">
                {user.email} • <span className="font-mono text-mono-sm">{user.employeeCode}</span>
              </span>
              <span className="text-body-sm text-light-on-surface-secondary">
                LoopSpring Technologies &amp; Consultancy PVT LTD
              </span>
            </div>
          </div>
          <Badge variant="success">Active Account</Badge>
        </Card>

        {/* Profile Information */}
        <Card className="p-xl flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md">Profile Information</h2>
          <form className="flex flex-col gap-lg" onSubmit={handleProfileSave} noValidate>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
              <InputField
                label="Full Name"
                name="fullName"
                value={fullName}
                error={profileErrors.fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <InputField
                label="Phone Number"
                name="phone"
                value={phone}
                error={profileErrors.phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
              <InputField label="Work Email" value={user.email} readOnly />
              <InputField
                label="Assigned Role"
                value={user.role.replace('_', ' ')}
                readOnly
              />
            </div>
            {profileMutation.error && <ErrorBanner message={profileMutation.error.message} />}
            <div className="flex justify-end">
              <Button type="submit" loading={profileMutation.isPending}>
                Save Profile Changes
              </Button>
            </div>
          </form>
        </Card>

        {/* Theme, Notifications & API URL */}
        <Card className="p-xl flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md">Appearance &amp; Platform Preferences</h2>
          <div className="flex flex-col divide-y divide-light-border">
            <div className="py-md flex items-center justify-between gap-md">
              <div className="flex flex-col">
                <span className="font-medium">Color Theme</span>
                <span className="text-body-sm text-light-on-surface-secondary">
                  Switch between Corporate Light and Deep Navy Dark mode.
                </span>
              </div>
              <Button
                variant="secondary"
                onClick={() => {
                  toggleTheme();
                  prefsMutation.mutate(notificationsEnabled);
                }}
              >
                Toggle Light / Dark ({theme})
              </Button>
            </div>
            <div className="py-md flex items-center justify-between gap-md">
              <div className="flex flex-col">
                <span className="font-medium">Desktop &amp; Android Notifications</span>
                <span className="text-body-sm text-light-on-surface-secondary">
                  Receive Tauri native alerts for executive-added shops and task updates.
                </span>
              </div>
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => {
                  setNotificationsEnabled(e.target.checked);
                  prefsMutation.mutate(e.target.checked);
                }}
                className="rounded border-light-border text-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="py-md flex flex-col sm:flex-row sm:items-end justify-between gap-md">
              <div className="flex-1">
                <InputField
                  label="Backend API Base URL"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  hint="Configurable REST API endpoint for Desktop, Web, and Android clients"
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => {
                  setApiBaseUrlOverride(apiUrlInput.trim() || null);
                  setStatusMsg('API Base URL updated.');
                }}
              >
                Apply URL
              </Button>
            </div>
          </div>
        </Card>

        {/* Security & Password */}
        <Card className="p-xl flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md">Security &amp; Password</h2>
          <form className="flex flex-col gap-lg" onSubmit={handlePasswordSave} noValidate>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
              <InputField
                label="Current Password"
                name="currentPassword"
                type="password"
                value={pwForm.current}
                error={pwErrors.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
                required
              />
              <InputField
                label="New Password"
                name="newPassword"
                type="password"
                placeholder="Minimum 8 characters"
                value={pwForm.next}
                error={pwErrors.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })}
                required
              />
              <InputField
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                value={pwForm.confirm}
                error={pwErrors.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                required
              />
            </div>
            {pwMutation.error && <ErrorBanner message={pwMutation.error.message} />}
            <div className="flex flex-wrap items-center justify-between gap-md pt-sm border-t border-light-border">
              <span className="text-body-sm text-light-on-surface-secondary">
                Current session: {getClientDeviceLabel()}
              </span>
              <div className="flex items-center gap-sm">
                <Button
                  variant="secondary"
                  className="border-danger text-danger-text"
                  onClick={async () => {
                    await apiRequest('/auth/logout-all', { method: 'POST' }).catch(() => {});
                    clearSession(null);
                    navigate('/login', { replace: true });
                  }}
                >
                  Sign Out All Sessions
                </Button>
                <Button type="submit" loading={pwMutation.isPending}>
                  Change Password
                </Button>
              </div>
            </div>
          </form>
        </Card>

        {/* Admin-Only Password Reset Requests Queue */}
        {isAdmin && (
          <Card className="overflow-hidden">
            <div className="px-xl py-lg border-b border-light-border flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-md">Password Reset Requests</h2>
                <p className="text-body-sm text-light-on-surface-secondary">
                  Review employee reset requests, generate a one-time temporary password, and
                  invalidate all existing sessions.
                </p>
              </div>
              <Badge variant="warning">
                {
                  (resetQueueQuery.data?.items ?? []).filter((r) => r.status === 'PENDING')
                    .length
                }{' '}
                Pending
              </Badge>
            </div>

            {issuedTempPassword && (
              <div className="m-lg p-lg rounded-lg border border-warning/40 bg-warning-light flex flex-wrap items-center justify-between gap-md">
                <div>
                  <span className="font-label text-label-md text-warning-text block">
                    One-Time Temporary Password for {issuedTempPassword.email} (Shown Once)
                  </span>
                  <span className="font-mono text-headline-md text-light-on-surface select-all">
                    {issuedTempPassword.temp}
                  </span>
                </div>
                <Button variant="secondary" onClick={() => setIssuedTempPassword(null)}>
                  Dismiss Notice
                </Button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Requested Email</th>
                    <th className="px-lg py-md text-label-md">Employee</th>
                    <th className="px-lg py-md text-label-md">Submitted</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                    <th className="px-lg py-md text-label-md text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {(resetQueueQuery.data?.items ?? []).map((req) => (
                    <tr key={req.id}>
                      <td className="px-lg py-md font-medium">{req.requestedEmail}</td>
                      <td className="px-lg py-md">
                        {req.employeeName
                          ? `${req.employeeName} (${req.employeeCode})`
                          : 'Unmatched Email'}
                      </td>
                      <td className="px-lg py-md tabular-nums">{formatDate(req.createdAt)}</td>
                      <td className="px-lg py-md">
                        <Badge
                          variant={
                            req.status === 'PENDING'
                              ? 'warning'
                              : req.status === 'RESOLVED'
                                ? 'success'
                                : 'neutral'
                          }
                        >
                          {req.status}
                        </Badge>
                      </td>
                      <td className="px-lg py-md text-right">
                        {req.status === 'PENDING' ? (
                          <div className="inline-flex items-center gap-sm">
                            <Button
                              className="px-md py-xs text-label-sm"
                              onClick={() => resolveResetMutation.mutate(req.id)}
                            >
                              Generate Temp Password
                            </Button>
                            <button
                              type="button"
                              onClick={() => dismissResetMutation.mutate(req.id)}
                              className="text-light-on-surface-secondary hover:underline font-label text-label-sm"
                            >
                              Dismiss
                            </button>
                          </div>
                        ) : (
                          <span className="text-body-sm text-light-on-surface-secondary">
                            {req.resolutionNote ?? 'Closed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(resetQueueQuery.data?.items ?? []).length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                      >
                        No password reset requests in queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={resetQueueQuery.data?.page ?? resetPage}
              pageSize={resetQueueQuery.data?.pageSize ?? DEFAULT_PAGE_SIZE}
              totalRecords={
                resetQueueQuery.data?.totalRecords ?? (resetQueueQuery.data?.items ?? []).length
              }
              totalPages={resetQueueQuery.data?.totalPages}
              onPageChange={setResetPage}
              itemLabel="requests"
            />
          </Card>
        )}
      </div>
    </AppShell>
  );
}
