import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR, formatDate, todayIso } from '../../../lib/formatters';
import { useAuthStore } from '../../../stores/auth.store';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, SelectField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  isValidEmail,
  isValidPhone,
  type FieldErrors,
} from '../../../lib/validation';
import type { EmployeeItem } from '../../../types/office';

export function EmployeeListPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN');
  const [search, setSearch] = useState(() => {
    try { return String(JSON.parse(sessionStorage.getItem('loopspring:employee-list') ?? '{}').search ?? ''); } catch { return ''; }
  });
  const [roleFilter, setRoleFilter] = useState(() => {
    try { return String(JSON.parse(sessionStorage.getItem('loopspring:employee-list') ?? '{}').roleFilter ?? 'ALL'); } catch { return 'ALL'; }
  });
  const [page, setPage] = useState(() => {
    try { return Math.max(1, Number(JSON.parse(sessionStorage.getItem('loopspring:employee-list') ?? '{}').page ?? 1)); } catch { return 1; }
  });

  useEffect(() => {
    sessionStorage.setItem('loopspring:employee-list', JSON.stringify({ search, roleFilter, page }));
  }, [search, roleFilter, page]);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter]);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<EmployeeItem | null>(null);
  const [addFieldErrors, setAddFieldErrors] = useState<FieldErrors>({});
  const [editFieldErrors, setEditFieldErrors] = useState<FieldErrors>({});
  const [resetConfirmTarget, setResetConfirmTarget] = useState<EmployeeItem | null>(null);
  const [resetMode, setResetMode] = useState<'AUTO' | 'CUSTOM'>('AUTO');
  const [customTempPassword, setCustomTempPassword] = useState('');
  const [customTempConfirm, setCustomTempConfirm] = useState('');
  const [resetFieldErrors, setResetFieldErrors] = useState<FieldErrors>({});
  const [oneTimeResetResult, setOneTimeResetResult] = useState<{
    fullName: string;
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [showOneTimeTempPw, setShowOneTimeTempPw] = useState(true);
  const [copiedTempPw, setCopiedTempPw] = useState(false);
  const [passwordVisibility, setPasswordVisibility] = useState<
    Record<
      string,
      { open: boolean; available: boolean; password?: string; message?: string; loading?: boolean }
    >
  >({});

  const [form, setForm] = useState({
    fullName: '',
    gender: 'Female',
    dob: '',
    phone: '',
    address: '',
    email: '',
    password: '',
    role: 'DEVELOPER' as 'DEVELOPER' | 'SALES_MANAGER' | 'SALES_EXECUTIVE',
    joinedDate: todayIso(),
    baseSalary: '',
    territory: '',
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['office', 'employees', search, roleFilter, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (roleFilter !== 'ALL') qs.set('role', roleFilter);
      return apiRequest<{
        items: EmployeeItem[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/office/employees?${qs.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/office/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          dob: form.dob || undefined,
          baseSalary: Number(form.baseSalary),
          territory: form.territory || undefined,
        }),
      }),
    onSuccess: () => {
      setAddOpen(false);
      setForm({
        fullName: '',
        gender: 'Female',
        dob: '',
        phone: '',
        address: '',
        email: '',
        password: '',
        role: 'DEVELOPER',
        joinedDate: todayIso(),
        baseSalary: '',
        territory: '',
      });
      void qc.invalidateQueries({ queryKey: ['office', 'employees'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editTarget) throw new Error('No employee selected');
      return apiRequest(`/office/employees/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editTarget.fullName,
          gender: editTarget.gender,
          dob: editTarget.dob || undefined,
          phone: editTarget.phone,
          address: editTarget.address,
          role: editTarget.role,
          joinedDate: editTarget.joinedDate,
          baseSalary: Number(editTarget.baseSalary ?? 0),
          territory: editTarget.territory || undefined,
          isActive: editTarget.isActive,
        }),
      });
    },
    onSuccess: () => {
      setEditTarget(null);
      void qc.invalidateQueries({ queryKey: ['office', 'employees'] });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (payload: { employeeId: string; temporaryPassword?: string }) =>
      apiRequest<{
        employeeId: string;
        fullName: string;
        email: string;
        temporaryPassword: string;
      }>(`/office/employees/${payload.employeeId}/reset-password`, {
        method: 'POST',
        ...(payload.temporaryPassword ? { body: JSON.stringify({ temporaryPassword: payload.temporaryPassword }) } : {}),
      }),
    onSuccess: (res) => {
      setResetConfirmTarget(null);
      setCustomTempPassword('');
      setCustomTempConfirm('');
      setResetFieldErrors({});
      setCopiedTempPw(false);
      setShowOneTimeTempPw(true);
      setOneTimeResetResult({
        fullName: res.fullName,
        email: res.email,
        temporaryPassword: res.temporaryPassword,
      });
      setPasswordVisibility((prev) => {
        const next = { ...prev };
        delete next[res.employeeId];
        return next;
      });
      void qc.invalidateQueries({ queryKey: ['office', 'employees'] });
    },
  });

  const employees = data?.items ?? [];

  const handleAddSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Full Name must be at least 2 characters';
    if (!isValidPhone(form.phone)) errs.phone = 'Enter a valid phone number (6–20 digits)';
    if (!form.address.trim()) errs.address = 'Address is required';
    if (!isValidEmail(form.email)) errs.email = 'Please enter a valid work email address';
    if (form.password.length < 8) errs.password = 'Temporary password must be at least 8 characters';
    if (!form.joinedDate) errs.joinedDate = 'Joined Date is required';
    if (form.baseSalary.trim() === '' || Number(form.baseSalary) < 0 || Number.isNaN(Number(form.baseSalary))) {
      errs.baseSalary = 'Base Salary must be 0 or greater';
    }

    if (Object.keys(errs).length > 0) {
      setAddFieldErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setAddFieldErrors({});
    createMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setAddFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const handleEditSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTarget) return;
    const errs: FieldErrors = {};
    if (editTarget.fullName.trim().length < 2) errs.fullName = 'Full Name must be at least 2 characters';
    if (!isValidPhone(editTarget.phone)) errs.phone = 'Enter a valid phone number (6–20 digits)';
    if (Number(editTarget.baseSalary ?? 0) < 0 || Number.isNaN(Number(editTarget.baseSalary ?? 0))) {
      errs.baseSalary = 'Base Salary must be 0 or greater';
    }
    if (Object.keys(errs).length > 0) {
      setEditFieldErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setEditFieldErrors({});
    updateMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setEditFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const handleResetPasswordSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resetConfirmTarget) return;

    if (resetMode === 'CUSTOM') {
      const errs: FieldErrors = {};
      if (customTempPassword.trim().length < 8) {
        errs.temporaryPassword = 'Temporary password must be at least 8 characters';
      }
      if (customTempConfirm !== customTempPassword) {
        errs.confirmPassword = 'Passwords do not match';
      }
      if (Object.keys(errs).length > 0) {
        setResetFieldErrors(errs);
        focusFirstInvalidField(errs, e.currentTarget);
        return;
      }
    }

    setResetFieldErrors({});
    resetPasswordMutation.mutate(
      {
        employeeId: resetConfirmTarget.id,
        temporaryPassword: resetMode === 'CUSTOM' ? customTempPassword : undefined,
      },
      {
        onError: (err) => {
          const parsed = extractApiFieldErrors(err);
          if (Object.keys(parsed.fieldErrors).length > 0) setResetFieldErrors(parsed.fieldErrors);
        },
      }
    );
  };

  const handleToggleEmployeePassword = async (employeeId: string) => {
    if (!isAdmin) return;
    const current = passwordVisibility[employeeId];
    if (current?.open) {
      setPasswordVisibility((prev) => ({
        ...prev,
        [employeeId]: { open: false, available: false },
      }));
      return;
    }

    setPasswordVisibility((prev) => ({
      ...prev,
      [employeeId]: { open: true, available: false, loading: true },
    }));

    try {
      const res = await apiRequest<{
        employeeId: string;
        available: boolean;
        password?: string;
        message?: string;
      }>(`/office/employees/${employeeId}/password-visibility`);
      setPasswordVisibility((prev) => ({
        ...prev,
        [employeeId]: {
          open: true,
          available: Boolean(res.available && res.password),
          password: res.available ? res.password : undefined,
          message: res.message,
          loading: false,
        },
      }));
    } catch (err) {
      setPasswordVisibility((prev) => ({
        ...prev,
        [employeeId]: {
          open: true,
          available: false,
          message: err instanceof Error ? err.message : 'Unable to retrieve password.',
          loading: false,
        },
      }));
    }
  };

  return (
    <AppShell breadcrumbs={['Office Management', 'Employees']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-office-light text-office-accent flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">groups</span>
          </div>
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <h1 className="font-headline text-headline-lg">Employee Directory</h1>
              <Badge variant="office">{employees.length} Total</Badge>
            </div>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Manage employee profiles, system roles, and base salaries. Only Admin can create or
              edit employee records.
            </p>
          </div>
        </div>
        <Button icon="add" onClick={() => setAddOpen(true)}>
          Add Employee
        </Button>
      </div>

      <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
        <div className="relative flex items-center w-full sm:w-80">
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary absolute left-md pointer-events-none">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, name, email, or phone..."
            className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated pl-2xl pr-md py-sm text-body-md"
          />
        </div>
        <div className="w-full sm:w-48">
          <ResponsiveSelect
            ariaLabel="Filter by role"
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { value: 'ALL', label: 'All Roles' },
              { value: 'DEVELOPER', label: 'Developer' },
              { value: 'SALES_MANAGER', label: 'Sales Manager' },
              { value: 'SALES_EXECUTIVE', label: 'Sales Executive' },
            ]}
          />
        </div>
      </Card>

      {isLoading && <LoadingSkeleton rows={5} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto overflow-y-hidden">
            <SerialNumberTable className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border dark:border-dark-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Employee ID</th>
                  <th className="px-lg py-md text-label-md">Employee Name</th>
                  <th className="px-lg py-md text-label-md">Email</th>
                  <th className="px-lg py-md text-label-md">Phone Number</th>
                  <th className="px-lg py-md text-label-md">Role</th>
                  <th className="px-lg py-md text-label-md">Joined Date</th>
                  <th className="px-lg py-md text-label-md text-right">Base Salary</th>
                  {isAdmin && <th className="px-lg py-md text-label-md">Password</th>}
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border dark:divide-dark-border">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-light-elevated/60 dark:hover:bg-dark-elevated/60">
                    <td className="px-lg py-md font-mono text-mono-sm text-light-on-surface-secondary tabular-nums">
                      {emp.employeeCode}
                    </td>
                    <td className="px-lg py-md font-medium">{emp.fullName}</td>
                    <td className="px-lg py-md text-light-on-surface-secondary">{emp.email}</td>
                    <td className="px-lg py-md tabular-nums">{emp.phone}</td>
                    <td className="px-lg py-md">
                      <Badge variant={emp.role === 'DEVELOPER' ? 'project' : 'sales'}>
                        {emp.role.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-lg py-md text-body-sm text-light-on-surface-secondary tabular-nums">
                      {formatDate(emp.joinedDate)}
                    </td>
                    <td className="px-lg py-md text-right font-medium tabular-nums">
                      {formatCurrencyINR(emp.baseSalary)}
                    </td>
                    {isAdmin && (
                      <td className="px-lg py-md">
                        {(() => {
                          const rowVis = passwordVisibility[emp.id];
                          const isOpen = Boolean(rowVis?.open);
                          const hasRevealedPassword = Boolean(
                            isOpen && rowVis?.available && rowVis.password
                          );
                          return (
                            <div className="inline-flex items-center gap-sm whitespace-nowrap">
                              {hasRevealedPassword ? (
                                <span
                                  data-testid={`revealed-password-${emp.id}`}
                                  className="font-mono text-light-on-surface dark:text-dark-on-surface select-all"
                                >
                                  {rowVis.password}
                                </span>
                              ) : isOpen && !rowVis?.loading ? (
                                <span
                                  className="text-[12px] text-light-on-surface-secondary"
                                  title={rowVis?.message}
                                >
                                  Reset required
                                </span>
                              ) : (
                                <span
                                  className="font-mono tracking-wider text-light-on-surface-secondary select-none"
                                  aria-label={`Masked password for ${emp.fullName}`}
                                >
                                  ••••••••
                                </span>
                              )}
                              <button
                                type="button"
                                disabled={rowVis?.loading}
                                title={isOpen ? 'Hide Password' : 'Show Password'}
                                aria-label={isOpen ? 'Hide Password' : 'Show Password'}
                                onClick={() => void handleToggleEmployeePassword(emp.id)}
                                className="inline-flex items-center justify-center p-1 rounded text-light-on-surface-secondary hover:bg-light-elevated hover:text-light-on-surface dark:hover:bg-dark-elevated transition-colors disabled:opacity-50"
                              >
                                <span
                                  className="material-symbols-outlined text-[18px]"
                                  aria-hidden="true"
                                >
                                  {isOpen ? 'visibility_off' : 'visibility'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  resetPasswordMutation.reset();
                                  setResetMode('AUTO');
                                  setCustomTempPassword('');
                                  setCustomTempConfirm('');
                                  setResetFieldErrors({});
                                  setResetConfirmTarget(emp);
                                }}
                                className="text-warning-text hover:underline font-label text-label-md whitespace-nowrap"
                              >
                                Reset Password
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                    )}
                    <td className="px-lg py-md text-right">
                      <div className="inline-flex items-center gap-sm whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/office/employees/${emp.id}`)}
                          className="text-office-accent hover:underline font-label text-label-md"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditTarget(emp)}
                          className="text-light-on-surface-secondary hover:text-light-on-surface font-label text-label-md"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {employees.length === 0 && (
                  <tr>
                    <td
                      colSpan={isAdmin ? 9 : 8}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No employees match your current search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data?.page ?? page}
            pageSize={data?.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data?.totalRecords ?? employees.length}
            totalPages={data?.totalPages}
            onPageChange={setPage}
            itemLabel="employees"
          />
        </Card>
      )}

      {/* Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Employee"
        maxWidth="max-w-2xl"
      >
        <form className="flex flex-col gap-xl" onSubmit={handleAddSubmit} noValidate>
          <div className="flex flex-col gap-md">
            <h3 className="font-headline text-headline-sm text-office-accent">
              Personal Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Full Name"
                name="fullName"
                value={form.fullName}
                error={addFieldErrors.fullName}
                onChange={(e) => {
                  setForm({ ...form, fullName: e.target.value });
                  if (addFieldErrors.fullName) setAddFieldErrors({ ...addFieldErrors, fullName: '' });
                }}
                required
              />
              <SelectField
                label="Gender"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </SelectField>
              <InputField
                label="Date of Birth"
                name="dob"
                type="date"
                value={form.dob}
                error={addFieldErrors.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
              />
              <InputField
                label="Phone Number"
                name="phone"
                type="tel"
                value={form.phone}
                error={addFieldErrors.phone}
                onChange={(e) => {
                  setForm({ ...form, phone: e.target.value });
                  if (addFieldErrors.phone) setAddFieldErrors({ ...addFieldErrors, phone: '' });
                }}
                required
              />
            </div>
            <InputField
              label="Address"
              name="address"
              value={form.address}
              error={addFieldErrors.address}
              onChange={(e) => {
                setForm({ ...form, address: e.target.value });
                if (addFieldErrors.address) setAddFieldErrors({ ...addFieldErrors, address: '' });
              }}
              required
            />
          </div>

          <div className="flex flex-col gap-md">
            <h3 className="font-headline text-headline-sm text-office-accent">
              Account &amp; Employment Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Work Email"
                name="email"
                type="email"
                value={form.email}
                error={addFieldErrors.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  if (addFieldErrors.email) setAddFieldErrors({ ...addFieldErrors, email: '' });
                }}
                required
              />
              <InputField
                label="Temporary Password"
                name="password"
                type="password"
                value={form.password}
                error={addFieldErrors.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  if (addFieldErrors.password) setAddFieldErrors({ ...addFieldErrors, password: '' });
                }}
                required
              />
              <SelectField
                label="Role"
                value={form.role}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role: e.target.value as 'DEVELOPER' | 'SALES_MANAGER' | 'SALES_EXECUTIVE',
                  })
                }
              >
                <option value="DEVELOPER">Developer</option>
                <option value="SALES_MANAGER">Sales Manager</option>
                <option value="SALES_EXECUTIVE">Sales Executive</option>
              </SelectField>
              <InputField
                label="Joined Date"
                name="joinedDate"
                type="date"
                value={form.joinedDate}
                error={addFieldErrors.joinedDate}
                onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
                required
              />
              <InputField
                label="Base Salary (INR)"
                name="baseSalary"
                type="number"
                value={form.baseSalary}
                error={addFieldErrors.baseSalary}
                onChange={(e) => {
                  setForm({ ...form, baseSalary: e.target.value });
                  if (addFieldErrors.baseSalary) setAddFieldErrors({ ...addFieldErrors, baseSalary: '' });
                }}
                required
              />
              {form.role === 'SALES_EXECUTIVE' && (
                <InputField
                  label="Territory"
                  value={form.territory}
                  onChange={(e) => setForm({ ...form, territory: e.target.value })}
                />
              )}
            </div>
          </div>

          {createMutation.error && (
            <ErrorBanner message={createMutation.error.message} />
          )}

          <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Save Employee
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Employee — ${editTarget?.fullName ?? ''}`}
        maxWidth="max-w-2xl"
      >
        {editTarget && (
          <form className="flex flex-col gap-lg" onSubmit={handleEditSubmit} noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Full Name"
                name="fullName"
                value={editTarget.fullName}
                error={editFieldErrors.fullName}
                onChange={(e) => setEditTarget({ ...editTarget, fullName: e.target.value })}
                required
              />
              <InputField
                label="Phone Number"
                name="phone"
                value={editTarget.phone}
                error={editFieldErrors.phone}
                onChange={(e) => setEditTarget({ ...editTarget, phone: e.target.value })}
                required
              />
              <SelectField
                label="Role"
                value={editTarget.role}
                onChange={(e) =>
                  setEditTarget({ ...editTarget, role: e.target.value as EmployeeItem['role'] })
                }
              >
                <option value="DEVELOPER">Developer</option>
                <option value="SALES_MANAGER">Sales Manager</option>
                <option value="SALES_EXECUTIVE">Sales Executive</option>
              </SelectField>
              <InputField
                label="Base Salary (INR)"
                name="baseSalary"
                type="number"
                value={editTarget.baseSalary ?? '0'}
                error={editFieldErrors.baseSalary}
                onChange={(e) => setEditTarget({ ...editTarget, baseSalary: e.target.value })}
                required
              />
              <InputField
                label="Address"
                value={editTarget.address}
                onChange={(e) => setEditTarget({ ...editTarget, address: e.target.value })}
              />
              <SelectField
                label="Account Status"
                value={editTarget.isActive ? 'true' : 'false'}
                onChange={(e) =>
                  setEditTarget({ ...editTarget, isActive: e.target.value === 'true' })
                }
              >
                <option value="true">Active</option>
                <option value="false">Disabled</option>
              </SelectField>
            </div>
            {updateMutation.error && <ErrorBanner message={updateMutation.error.message} />}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Admin Password Reset Modal */}
      <Modal
        open={Boolean(resetConfirmTarget)}
        onClose={() => setResetConfirmTarget(null)}
        title="Confirm Admin Password Reset"
        maxWidth="max-w-md"
      >
        {resetConfirmTarget && (
          <form className="flex flex-col gap-md" onSubmit={handleResetPasswordSubmit} noValidate>
            <p className="text-body-md">
              Reset password for <strong>{resetConfirmTarget.fullName}</strong> (
              {resetConfirmTarget.email})?
            </p>
            <p className="text-body-sm text-light-on-surface-secondary">
              This immediately invalidates all active sessions for this employee and requires them
              to set a new password on their next login.
            </p>
            <div className="grid grid-cols-2 gap-sm">
              <button
                type="button"
                onClick={() => {
                  setResetMode('AUTO');
                  setResetFieldErrors({});
                }}
                className={`py-sm px-md rounded-md font-label text-label-sm border transition-colors ${
                  resetMode === 'AUTO'
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'border-light-border dark:border-dark-border hover:bg-light-elevated'
                }`}
              >
                Auto-generate Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetMode('CUSTOM');
                  setResetFieldErrors({});
                }}
                className={`py-sm px-md rounded-md font-label text-label-sm border transition-colors ${
                  resetMode === 'CUSTOM'
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'border-light-border dark:border-dark-border hover:bg-light-elevated'
                }`}
              >
                Set Custom Password
              </button>
            </div>
            {resetMode === 'CUSTOM' && (
              <div className="flex flex-col gap-sm">
                <InputField
                  label="Temporary Password"
                  name="temporaryPassword"
                  type="password"
                  value={customTempPassword}
                  error={resetFieldErrors.temporaryPassword}
                  onChange={(e) => {
                    setCustomTempPassword(e.target.value);
                    if (resetFieldErrors.temporaryPassword) {
                      setResetFieldErrors({ ...resetFieldErrors, temporaryPassword: '' });
                    }
                  }}
                  placeholder="Minimum 8 characters"
                  required
                />
                <InputField
                  label="Confirm Temporary Password"
                  name="confirmPassword"
                  type="password"
                  value={customTempConfirm}
                  error={resetFieldErrors.confirmPassword}
                  onChange={(e) => {
                    setCustomTempConfirm(e.target.value);
                    if (resetFieldErrors.confirmPassword) {
                      setResetFieldErrors({ ...resetFieldErrors, confirmPassword: '' });
                    }
                  }}
                  required
                />
              </div>
            )}
            {resetPasswordMutation.error && (
              <ErrorBanner message={resetPasswordMutation.error.message} />
            )}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setResetConfirmTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={resetPasswordMutation.isPending}>
                {resetMode === 'CUSTOM'
                  ? 'Set Temporary Password'
                  : 'Generate Temporary Password'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* One-Time Temporary Password Modal (never persisted in plaintext) */}
      <Modal
        open={Boolean(oneTimeResetResult)}
        onClose={() => setOneTimeResetResult(null)}
        title="Temporary Password Generated (Shown Once)"
        maxWidth="max-w-md"
        footer={
          <Button onClick={() => setOneTimeResetResult(null)}>
            I Have Saved This Password
          </Button>
        }
      >
        {oneTimeResetResult && (
          <div className="flex flex-col gap-md">
            <p className="text-body-sm text-light-on-surface-secondary">
              Share this one-time temporary password securely with{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {oneTimeResetResult.fullName}
              </strong>
              . It will not be shown again once closed.
            </p>
            <div className="p-md rounded-md border border-light-border dark:border-dark-border bg-light-elevated dark:bg-dark-elevated flex items-center justify-between gap-md">
              <code
                data-testid="one-time-temp-password"
                className="font-mono text-body-md select-all"
              >
                {showOneTimeTempPw ? oneTimeResetResult.temporaryPassword : '••••••••••••'}
              </code>
              <div className="inline-flex items-center gap-xs shrink-0">
                <button
                  type="button"
                  title={showOneTimeTempPw ? 'Hide Password' : 'Show Password'}
                  aria-label={showOneTimeTempPw ? 'Hide Password' : 'Show Password'}
                  onClick={() => setShowOneTimeTempPw((v) => !v)}
                  className="inline-flex items-center justify-center p-xs rounded text-light-on-surface-secondary hover:bg-light-card hover:text-light-on-surface dark:hover:bg-dark-card transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {showOneTimeTempPw ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
                <Button
                  variant="secondary"
                  className="px-sm py-xs text-label-sm"
                  onClick={() => {
                    void navigator.clipboard?.writeText(oneTimeResetResult.temporaryPassword);
                    setCopiedTempPw(true);
                  }}
                >
                  {copiedTempPw ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
            <p className="text-[12px] text-warning-text">
              Password change is now required on this employee&apos;s next login. Existing sessions
              have been revoked and this reset has been logged to audit history.
            </p>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
