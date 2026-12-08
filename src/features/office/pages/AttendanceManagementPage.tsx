import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDownloadBinary, apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatDate, formatTime12Hour, shiftTimePeriod, todayIso } from '../../../lib/formatters';
import { saveBinaryFile } from '../../../lib/platform/files';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card, KpiCard } from '../../../components/ui/Card';
import { InputField, SelectField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  parseTimeMinutes,
  toInputTime24,
  type FieldErrors,
} from '../../../lib/validation';
import type { AttendanceRow } from '../../../types/office';

export function AttendanceManagementPage() {
  const availableYears = useAvailableYears('attendance');
  const qc = useQueryClient();
  const now = new Date();
  const [mode, setMode] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [date, setDate] = useState(todayIso());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [mode, date, month, year, search, role]);
  const [editRow, setEditRow] = useState<AttendanceRow | null>(null);
  const [removeRow, setRemoveRow] = useState<AttendanceRow | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const [updatingEmpId, setUpdatingEmpId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formFieldErrors, setFormFieldErrors] = useState<FieldErrors>({});
  const [formState, setFormState] = useState({
    officeInTime: '',
    officeOutTime: '',
    status: 'Present' as 'Present' | 'Absent' | 'Remove Attendance',
  });

  const dailyQuery = useQuery({
    queryKey: ['office', 'attendance', 'daily', date, search, role, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        date,
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (role !== 'ALL') qs.set('role', role);
      return apiRequest<{
        summary: { trackedEmployees: number; present: number; absent: number; rate: number };
        rows: AttendanceRow[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/office/attendance/daily?${qs.toString()}`);
    },
    enabled: mode === 'daily',
  });

  const monthlyQuery = useQuery({
    queryKey: ['office', 'attendance', 'monthly', month, year, search, role, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        month: String(month),
        year: String(year),
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (role !== 'ALL') qs.set('role', role);
      return apiRequest<{
        items: Array<{
          employeeId: string;
          employeeName: string;
          role: string;
          month: number;
          year: number;
          presentDays: number;
          absentDays: number;
          attendanceRate: number;
        }>;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/office/attendance/monthly?${qs.toString()}`);
    },
    enabled: mode === 'monthly',
  });

  const yearlyQuery = useQuery({
    queryKey: ['office', 'attendance', 'yearly', year, search, role, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        year: String(year),
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (role !== 'ALL') qs.set('role', role);
      return apiRequest<{
        items: Array<{
          employeeId: string;
          employeeName: string;
          role: string;
          year: number;
          totalPresent: number;
          totalAbsent: number;
          annualRate: number;
        }>;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/office/attendance/yearly?${qs.toString()}`);
    },
    enabled: mode === 'yearly',
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!editRow) throw new Error('No employee selected');
      return apiRequest('/office/attendance', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: editRow.employeeId,
          workDate: date,
          officeInTime: formState.status === 'Absent' ? null : formState.officeInTime.trim() || null,
          officeOutTime: formState.status === 'Absent' ? null : formState.officeOutTime.trim() || null,
          status: formState.status,
        }),
      });
    },
    onSuccess: () => {
      setEditRow(null);
      setFormFieldErrors({});
      void qc.invalidateQueries({ queryKey: ['office', 'attendance'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (payload: { employeeId: string; workDate: string; reason?: string }) => {
      const qs = new URLSearchParams();
      if (payload.reason?.trim()) qs.set('reason', payload.reason.trim());
      const querySuffix = qs.toString() ? `?${qs.toString()}` : '';
      return apiRequest(
        `/office/attendance/${payload.employeeId}/${payload.workDate}${querySuffix}`,
        { method: 'DELETE' }
      );
    },
    onSuccess: () => {
      const name = removeRow?.employeeName ?? '';
      setRemoveRow(null);
      setRemoveReason('');
      setEditRow(null);
      setStatusFeedback({
        type: 'success',
        message: `Removed attendance record for ${name} on ${formatDate(date)}.`,
      });
      void qc.invalidateQueries({ queryKey: ['office', 'attendance'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleInlineAttendanceStatus = async (
    row: AttendanceRow,
    nextStatus: 'Present' | 'Absent' | 'Remove Attendance'
  ) => {
    setStatusFeedback(null);
    if (nextStatus === 'Remove Attendance') {
      removeMutation.reset();
      setRemoveReason('');
      setRemoveRow(row);
      return;
    }

    // If marking Present manually and no times exist yet, open modal so Admin explicitly picks times (no auto-fill)
    if (nextStatus === 'Present' && !row.officeInTime && !row.officeOutTime) {
      setFormFieldErrors({});
      saveMutation.reset();
      setFormState({
        officeInTime: '',
        officeOutTime: '',
        status: 'Present',
      });
      setEditRow(row);
      return;
    }

    const key = ['office', 'attendance', 'daily', date, search, role, page] as const;
    type DailyResp = {
      date: string;
      summary: { total: number; present: number; absent: number; unmarked: number };
      rows: AttendanceRow[];
    };
    const prev = qc.getQueryData<DailyResp>(key);
    setUpdatingEmpId(row.employeeId);
    if (prev) {
      qc.setQueryData<DailyResp>(key, {
        ...prev,
        rows: prev.rows.map((r) =>
          r.employeeId === row.employeeId
            ? {
                ...r,
                status: nextStatus,
                officeInTime: nextStatus === 'Absent' ? null : r.officeInTime,
                officeOutTime: nextStatus === 'Absent' ? null : r.officeOutTime,
              }
            : r
        ),
      });
    }
    try {
      await apiRequest('/office/attendance', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: row.employeeId,
          workDate: date,
          officeInTime: nextStatus === 'Absent' ? null : row.officeInTime ?? null,
          officeOutTime: nextStatus === 'Absent' ? null : row.officeOutTime ?? null,
          status: nextStatus,
        }),
      });
      setStatusFeedback({
        type: 'success',
        message: `Marked ${row.employeeName} as ${nextStatus}.`,
      });
      void qc.invalidateQueries({ queryKey: ['office', 'attendance'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      if (prev) qc.setQueryData(key, prev);
      setStatusFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update attendance status',
      });
    } finally {
      setUpdatingEmpId(null);
    }
  };

  const handleExport = async () => {
    const qs = new URLSearchParams({
      mode,
      date,
      month: String(month),
      year: String(year),
    });
    const bytes = await apiDownloadBinary(`/office/attendance/export?${qs.toString()}`);
    await saveBinaryFile({
      bytes,
      defaultFilename: `attendance-${mode}-${year}.csv`,
      mimeType: 'text/csv;charset=utf-8',
      filterName: 'CSV File',
      extensions: ['csv'],
    });
  };

  const openEditor = (row: AttendanceRow) => {
    saveMutation.reset();
    setFormFieldErrors({});
    setFormState({
      officeInTime: row.status === 'Present' ? toInputTime24(row.officeInTime) : '',
      officeOutTime: row.status === 'Present' ? toInputTime24(row.officeOutTime) : '',
      status: row.status ?? 'Present',
    });
    setEditRow(row);
  };

  const handleSave = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editRow) return;

    if (formState.status === 'Remove Attendance') {
      setRemoveReason('');
      setRemoveRow(editRow);
      return;
    }

    const errs: FieldErrors = {};
    if (formState.status === 'Present') {
      const inMins = formState.officeInTime.trim()
        ? parseTimeMinutes(formState.officeInTime)
        : null;
      const outMins = formState.officeOutTime.trim()
        ? parseTimeMinutes(formState.officeOutTime)
        : null;
      if (formState.officeInTime.trim() && inMins === null) {
        errs.officeInTime = 'Please select a valid Office In Time';
      }
      if (formState.officeOutTime.trim() && outMins === null) {
        errs.officeOutTime = 'Please select a valid Office Out Time';
      }
      if (inMins !== null && outMins !== null && outMins <= inMins) {
        errs.officeOutTime = 'Office Out Time must be later than Office In Time';
      }
    }

    if (Object.keys(errs).length > 0) {
      setFormFieldErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }

    setFormFieldErrors({});
    saveMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) {
          setFormFieldErrors(parsed.fieldErrors);
        }
      },
    });
  };

  return (
    <AppShell breadcrumbs={['Office Management', 'Attendance']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-office-light text-office-accent flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">event_available</span>
          </div>
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg">Attendance Management</h1>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Admin-only manual Office In/Out recording, daily logs, monthly rollups, and yearly
              attendance reports. Active leave dates sync automatically as Absent.
            </p>
          </div>
        </div>
        <Button variant="secondary" icon="download" onClick={() => void handleExport()}>
          Export Report
        </Button>
      </div>

      {dailyQuery.data && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
          <KpiCard
            label="Tracked Employees"
            value={dailyQuery.data.summary.trackedEmployees}
            icon="groups"
          />
          <KpiCard
            label="Present"
            value={dailyQuery.data.summary.present}
            icon="check_circle"
            accentClass="bg-success-light text-success-text"
            valueClass="text-success-text"
          />
          <KpiCard
            label="Absent"
            value={dailyQuery.data.summary.absent}
            icon="cancel"
            accentClass="bg-danger-light text-danger-text"
            valueClass="text-danger-text"
          />
          <KpiCard
            label="Attendance %"
            value={`${dailyQuery.data.summary.rate}%`}
            icon="percent"
          />
        </section>
      )}

      <Card className="p-lg flex flex-col gap-lg">
        <div className="flex flex-wrap items-center justify-between gap-md border-b border-light-border dark:border-dark-border pb-md">
          <div className="flex items-center gap-md">
            {(
              [
                ['daily', 'Daily Attendance'],
                ['monthly', 'Monthly Report'],
                ['yearly', 'Yearly Report'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-md py-xs rounded font-label text-label-md whitespace-nowrap ${
                  mode === k
                    ? 'bg-office-light text-office-accent'
                    : 'text-light-on-surface-secondary hover:bg-light-elevated'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-sm">
            <input
              type="search"
              placeholder="Search employee..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated px-md py-xs text-body-md"
            />
            <div className="w-40">
              <ResponsiveSelect
                ariaLabel="Filter role"
                value={role}
                onChange={setRole}
                size="sm"
                options={[
                  { value: 'ALL', label: 'All Roles' },
                  { value: 'DEVELOPER', label: 'Developer' },
                  { value: 'SALES_MANAGER', label: 'Sales Manager' },
                  { value: 'SALES_EXECUTIVE', label: 'Sales Executive' },
                ]}
              />
            </div>
            {mode === 'daily' && (
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-md py-xs text-body-md"
              />
            )}
            {mode === 'monthly' && (
              <div className="w-36">
                <ResponsiveSelect
                  ariaLabel="Filter month"
                  value={String(month)}
                  onChange={(v) => setMonth(Number(v))}
                  size="sm"
                  options={Array.from({ length: 12 }, (_, i) => ({
                    value: String(i + 1),
                    label: new Date(2026, i, 1).toLocaleString('en-US', { month: 'long' }),
                  }))}
                />
              </div>
            )}
            {mode !== 'daily' && (
              <div className="w-28">
                <ResponsiveSelect
                  ariaLabel="Filter year"
                  value={String(year)}
                  onChange={(v) => setYear(Number(v))}
                  size="sm"
                  options={availableYears.map((y) => ({
                    value: String(y),
                    label: String(y),
                  }))}
                />
              </div>
            )}
          </div>
        </div>

        {statusFeedback && (
          <div
            className={`mx-lg mb-md px-md py-sm rounded border text-body-sm flex items-center justify-between ${
              statusFeedback.type === 'error'
                ? 'bg-danger-light/60 border-danger text-danger-text'
                : 'bg-success-light/60 border-success text-success-text'
            }`}
          >
            <span>{statusFeedback.message}</span>
            <button type="button" onClick={() => setStatusFeedback(null)} className="underline text-label-sm">
              Dismiss
            </button>
          </div>
        )}

        {(dailyQuery.isLoading || monthlyQuery.isLoading || yearlyQuery.isLoading) && (
          <LoadingSkeleton rows={4} />
        )}

        {mode === 'daily' && dailyQuery.data && (
          <>
            <div className="overflow-x-auto">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Employee Name</th>
                    <th className="px-lg py-md text-label-md">Role</th>
                    <th className="px-lg py-md text-label-md">Date</th>
                    <th className="px-lg py-md text-label-md">Office In Time</th>
                    <th className="px-lg py-md text-label-md">Office Out Time</th>
                    <th className="px-lg py-md text-label-md">Attendance Status</th>
                    <th className="px-lg py-md text-label-md text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {dailyQuery.data.rows.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-light-elevated/60">
                      <td className="px-lg py-md font-medium">{row.employeeName}</td>
                      <td className="px-lg py-md text-light-on-surface-secondary">
                        {row.role.replace('_', ' ')}
                      </td>
                      <td className="px-lg py-md tabular-nums">{formatDate(row.workDate)}</td>
                      <td className="px-lg py-md tabular-nums">
                        {row.status === 'Present' ? formatTime12Hour(row.officeInTime) : '—'}
                      </td>
                      <td className="px-lg py-md tabular-nums">
                        {row.status === 'Present' ? formatTime12Hour(row.officeOutTime) : '—'}
                      </td>
                      <td className="px-lg py-md">
                        {row.source === 'LEAVE_SYNC' ? (
                          <div className="inline-flex items-center gap-xs">
                            <Badge variant="danger">Absent (Leave)</Badge>
                            <button
                              type="button"
                              onClick={() => {
                                removeMutation.reset();
                                setRemoveReason('');
                                setRemoveRow(row);
                              }}
                              className="text-danger-text hover:underline text-label-sm font-label"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <StatusDropdown<'Present' | 'Absent' | 'Remove Attendance' | ''>
                            ariaLabel={`Attendance status for ${row.employeeName}`}
                            value={row.status ?? ''}
                            placeholder="Mark Status..."
                            options={
                              row.status
                                ? ['Present', 'Absent', 'Remove Attendance']
                                : ['Present', 'Absent']
                            }
                            loading={updatingEmpId === row.employeeId}
                            onChange={(nextStatus) => {
                              if (
                                nextStatus === 'Present' ||
                                nextStatus === 'Absent' ||
                                nextStatus === 'Remove Attendance'
                              ) {
                                void handleInlineAttendanceStatus(row, nextStatus);
                              }
                            }}
                          />
                        )}
                      </td>
                      <td className="px-lg py-md text-right">
                        <button
                          type="button"
                          onClick={() => openEditor(row)}
                          className="text-office-accent hover:underline font-label text-label-md"
                        >
                          {row.status ? 'Edit' : 'Record'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {dailyQuery.data.rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                      >
                        No attendance records match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
            </div>
            <PaginationBar
              page={dailyQuery.data.page ?? page}
              pageSize={dailyQuery.data.pageSize ?? DEFAULT_PAGE_SIZE}
              totalRecords={dailyQuery.data.totalRecords ?? dailyQuery.data.rows.length}
              totalPages={dailyQuery.data.totalPages}
              onPageChange={setPage}
              itemLabel="employees"
            />
          </>
        )}

        {mode === 'monthly' && monthlyQuery.data && (
          <>
            <div className="overflow-x-auto">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Employee Name</th>
                    <th className="px-lg py-md text-label-md">Period</th>
                    <th className="px-lg py-md text-label-md text-right">Present Days</th>
                    <th className="px-lg py-md text-label-md text-right">Absent Days</th>
                    <th className="px-lg py-md text-label-md text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {monthlyQuery.data.items.map((r) => (
                    <tr key={r.employeeId}>
                      <td className="px-lg py-md font-medium">{r.employeeName}</td>
                      <td className="px-lg py-md">
                        {new Date(2026, r.month - 1, 1).toLocaleString('en-US', { month: 'long' })}{' '}
                        {r.year}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-success-text">
                        {r.presentDays}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-danger-text">
                        {r.absentDays}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums font-medium">
                        {r.attendanceRate}%
                      </td>
                    </tr>
                  ))}
                  {monthlyQuery.data.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                      >
                        No monthly attendance records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
            </div>
            <PaginationBar
              page={monthlyQuery.data.page ?? page}
              pageSize={monthlyQuery.data.pageSize ?? DEFAULT_PAGE_SIZE}
              totalRecords={monthlyQuery.data.totalRecords ?? monthlyQuery.data.items.length}
              totalPages={monthlyQuery.data.totalPages}
              onPageChange={setPage}
              itemLabel="employees"
            />
          </>
        )}

        {mode === 'yearly' && yearlyQuery.data && (
          <>
            <div className="overflow-x-auto">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Employee Name</th>
                    <th className="px-lg py-md text-label-md">Year</th>
                    <th className="px-lg py-md text-label-md text-right">Total Present</th>
                    <th className="px-lg py-md text-label-md text-right">Total Absent</th>
                    <th className="px-lg py-md text-label-md text-right">Annual Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {yearlyQuery.data.items.map((r) => (
                    <tr key={r.employeeId}>
                      <td className="px-lg py-md font-medium">{r.employeeName}</td>
                      <td className="px-lg py-md tabular-nums">{r.year}</td>
                      <td className="px-lg py-md text-right tabular-nums text-success-text">
                        {r.totalPresent}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-danger-text">
                        {r.totalAbsent}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums font-medium">
                        {r.annualRate}%
                      </td>
                    </tr>
                  ))}
                  {yearlyQuery.data.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                      >
                        No yearly attendance records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
            </div>
            <PaginationBar
              page={yearlyQuery.data.page ?? page}
              pageSize={yearlyQuery.data.pageSize ?? DEFAULT_PAGE_SIZE}
              totalRecords={yearlyQuery.data.totalRecords ?? yearlyQuery.data.items.length}
              totalPages={yearlyQuery.data.totalPages}
              onPageChange={setPage}
              itemLabel="employees"
            />
          </>
        )}
      </Card>

      <Modal
        open={Boolean(editRow)}
        onClose={() => setEditRow(null)}
        title={`Record Attendance — ${editRow?.employeeName ?? ''}`}
        maxWidth="max-w-md"
      >
        <form className="flex flex-col gap-lg" onSubmit={handleSave} noValidate>
          <p className="text-body-sm text-light-on-surface-secondary">
            Date: <strong className="tabular-nums">{formatDate(date)}</strong>
          </p>
          <SelectField
            label="Attendance Status"
            name="status"
            value={formState.status}
            error={formFieldErrors.status}
            onChange={(e) => {
              const nextStatus = e.target.value as 'Present' | 'Absent' | 'Remove Attendance';
              setFormFieldErrors({});
              setFormState({
                status: nextStatus,
                officeInTime: nextStatus === 'Present' ? formState.officeInTime : '',
                officeOutTime: nextStatus === 'Present' ? formState.officeOutTime : '',
              });
            }}
          >
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
            {editRow?.status && <option value="Remove Attendance">Remove Attendance</option>}
          </SelectField>
          {formState.status === 'Present' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div className="flex flex-col gap-xs">
                <InputField
                  label="Office In Time"
                  name="officeInTime"
                  type="time"
                  value={formState.officeInTime}
                  error={formFieldErrors.officeInTime}
                  onChange={(e) => {
                    setFormState({ ...formState, officeInTime: e.target.value });
                    if (formFieldErrors.officeInTime || formFieldErrors.officeOutTime) {
                      setFormFieldErrors({});
                    }
                  }}
                />
                <div className="flex items-center justify-between gap-xs text-[12px] text-light-on-surface-secondary">
                  <span className="tabular-nums font-medium">
                    {formState.officeInTime
                      ? formatTime12Hour(formState.officeInTime)
                      : 'Select time (12-hr AM/PM)'}
                  </span>
                  {formState.officeInTime && (
                    <div className="inline-flex rounded border border-light-border dark:border-dark-border overflow-hidden">
                      {(['AM', 'PM'] as const).map((period) => {
                        const active = formatTime12Hour(formState.officeInTime).endsWith(period);
                        return (
                          <button
                            key={period}
                            type="button"
                            onClick={() =>
                              setFormState({
                                ...formState,
                                officeInTime: shiftTimePeriod(formState.officeInTime, period),
                              })
                            }
                            className={`px-xs py-[2px] text-[11px] font-label ${
                              active
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-light-card dark:bg-dark-card text-light-on-surface-secondary hover:bg-light-elevated'
                            }`}
                          >
                            {period}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-xs">
                <InputField
                  label="Office Out Time"
                  name="officeOutTime"
                  type="time"
                  value={formState.officeOutTime}
                  error={formFieldErrors.officeOutTime}
                  onChange={(e) => {
                    setFormState({ ...formState, officeOutTime: e.target.value });
                    if (formFieldErrors.officeOutTime) setFormFieldErrors({});
                  }}
                />
                <div className="flex items-center justify-between gap-xs text-[12px] text-light-on-surface-secondary">
                  <span className="tabular-nums font-medium">
                    {formState.officeOutTime
                      ? formatTime12Hour(formState.officeOutTime)
                      : 'Select time (12-hr AM/PM)'}
                  </span>
                  {formState.officeOutTime && (
                    <div className="inline-flex rounded border border-light-border dark:border-dark-border overflow-hidden">
                      {(['AM', 'PM'] as const).map((period) => {
                        const active = formatTime12Hour(formState.officeOutTime).endsWith(period);
                        return (
                          <button
                            key={period}
                            type="button"
                            onClick={() =>
                              setFormState({
                                ...formState,
                                officeOutTime: shiftTimePeriod(formState.officeOutTime, period),
                              })
                            }
                            className={`px-xs py-[2px] text-[11px] font-label ${
                              active
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-light-card dark:bg-dark-card text-light-on-surface-secondary hover:bg-light-elevated'
                            }`}
                          >
                            {period}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          {formState.status === 'Absent' && (
            <p className="text-body-sm text-light-on-surface-secondary">
              Recording Absent clears Office In and Office Out times for this date.
            </p>
          )}
          {saveMutation.error && <ErrorBanner message={saveMutation.error.message} />}
          <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
            <Button variant="secondary" onClick={() => setEditRow(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={formState.status === 'Remove Attendance' ? 'secondary' : 'primary'}
              className={
                formState.status === 'Remove Attendance'
                  ? 'bg-danger text-white border-danger hover:opacity-90'
                  : ''
              }
              loading={saveMutation.isPending}
            >
              {formState.status === 'Remove Attendance' ? 'Remove Attendance' : 'Save Attendance'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Attendance Removal Modal */}
      <Modal
        open={Boolean(removeRow)}
        onClose={() => setRemoveRow(null)}
        title="Confirm Remove Attendance"
        maxWidth="max-w-md"
        footer={
          removeRow && (
            <>
              <Button variant="secondary" onClick={() => setRemoveRow(null)}>
                Cancel
              </Button>
              <Button
                variant="secondary"
                className="bg-danger text-white border-danger hover:opacity-90"
                loading={removeMutation.isPending}
                onClick={() =>
                  removeMutation.mutate({
                    employeeId: removeRow.employeeId,
                    workDate: date,
                    reason: removeReason,
                  })
                }
              >
                Confirm Removal
              </Button>
            </>
          )
        }
      >
        {removeRow && (
          <div className="flex flex-col gap-md">
            <p className="text-body-md">
              Remove attendance record for <strong>{removeRow.employeeName}</strong> on{' '}
              <strong className="tabular-nums">{formatDate(date)}</strong>?
            </p>
            <p className="text-body-sm text-light-on-surface-secondary">
              This removes the active entry from attendance views and reports while keeping a
              permanent audit trail. You can record a corrected status afterward.
            </p>
            <InputField
              label="Removal Reason (Optional)"
              placeholder="e.g. Recorded under wrong employee or holiday"
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
            />
            {removeMutation.error && <ErrorBanner message={removeMutation.error.message} />}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
