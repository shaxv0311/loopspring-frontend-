import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatCurrencyINR, formatDate, formatTime12Hour, getInitials } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { paginateItems, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import type { EmployeeItem } from '../../../types/office';

interface EmployeeProfileResponse {
  employee: EmployeeItem;
  attendanceSummary: {
    presentDays: number;
    absentDays: number;
    rate: number;
    month: number;
    year: number;
  };
  attendance: Array<{
    id: string;
    workDate: string;
    officeInTime: string | null;
    officeOutTime: string | null;
    status: 'Present' | 'Absent';
    source: string;
  }>;
  leaves: Array<{
    id: string;
    leaveDate: string;
    submittedDate: string;
    status: 'ACTIVE' | 'REVOKED';
    reason: string;
  }>;
  salaries: Array<{
    id: string;
    month: number;
    year: number;
    baseSalary: string;
    paidAmount: string;
    currentMonthBalance: string;
    previousBalance: string;
    status: 'Paid' | 'Unpaid' | 'Partial';
  }>;
}

export function EmployeeProfilePage() {
  const availableYears = useAvailableYears('attendance');
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<'overview' | 'attendance' | 'leave' | 'salary'>('overview');
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [attPage, setAttPage] = useState(1);
  const [leavePage, setLeavePage] = useState(1);
  const [salaryPage, setSalaryPage] = useState(1);

  useEffect(() => {
    setAttPage(1);
  }, [month, year]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['office', 'employee', id, month, year],
    queryFn: () =>
      apiRequest<EmployeeProfileResponse>(
        `/office/employees/${id}?month=${month}&year=${year}`
      ),
    enabled: Boolean(id),
  });

  return (
    <AppShell breadcrumbs={['Employees', data?.employee.fullName ?? 'Profile']}>
      {isLoading && <LoadingSkeleton rows={6} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <>
          <Card className="p-xl flex flex-wrap items-center justify-between gap-lg">
            <div className="flex items-center gap-lg">
              <div className="w-16 h-16 rounded-full bg-office-light text-office-accent flex items-center justify-center font-headline text-headline-lg shrink-0">
                {getInitials(data.employee.fullName)}
              </div>
              <div className="flex flex-col gap-xs">
                <div className="flex flex-wrap items-center gap-sm">
                  <h1 className="font-headline text-headline-lg">{data.employee.fullName}</h1>
                  <Badge variant={data.employee.role === 'DEVELOPER' ? 'project' : 'sales'}>
                    {data.employee.role.replace('_', ' ')}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-md text-body-sm text-light-on-surface-secondary">
                  <span className="font-mono text-mono-sm">ID: {data.employee.employeeCode}</span>
                  <span>•</span>
                  <span>Joined {formatDate(data.employee.joinedDate)}</span>
                  <span>•</span>
                  <span>{data.employee.email}</span>
                </div>
              </div>
            </div>
          </Card>

          <div className="border-b border-light-border dark:border-dark-border flex items-center gap-lg overflow-x-auto">
            {(
              [
                ['overview', 'Overview'],
                ['attendance', 'Attendance'],
                ['leave', 'Leave History'],
                ['salary', 'Salary History'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`pb-md font-label text-label-lg whitespace-nowrap ${
                  tab === key
                    ? 'text-office-accent border-b-2 border-office-accent'
                    : 'text-light-on-surface-secondary hover:text-light-on-surface'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-lg">
              <Card className="p-xl flex flex-col gap-md">
                <h2 className="font-headline text-headline-md pb-sm border-b border-light-border">
                  Personal &amp; Contact Information
                </h2>
                <div className="grid grid-cols-2 gap-md text-body-md">
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Full Name
                    </span>
                    <span>{data.employee.fullName}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Gender
                    </span>
                    <span>{data.employee.gender}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Date of Birth
                    </span>
                    <span className="tabular-nums">{formatDate(data.employee.dob)}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Phone Number
                    </span>
                    <span className="tabular-nums">{data.employee.phone}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Address
                    </span>
                    <span>{data.employee.address || '—'}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-xl flex flex-col gap-md">
                <h2 className="font-headline text-headline-md pb-sm border-b border-light-border">
                  Employment &amp; Compensation
                </h2>
                <div className="grid grid-cols-2 gap-md text-body-md">
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Employee ID
                    </span>
                    <span className="font-mono text-mono-sm">{data.employee.employeeCode}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      System Role
                    </span>
                    <span>{data.employee.role.replace('_', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Joined Date
                    </span>
                    <span className="tabular-nums">{formatDate(data.employee.joinedDate)}</span>
                  </div>
                  <div>
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Base Salary
                    </span>
                    <span className="font-headline text-headline-md text-office-accent tabular-nums">
                      {formatCurrencyINR(data.employee.baseSalary)} / mo
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-label-md text-light-on-surface-secondary block">
                      Work Email
                    </span>
                    <span>
                      {data.employee.email} ({data.employee.isActive ? 'Active' : 'Disabled'})
                    </span>
                  </div>
                </div>
              </Card>
            </section>
          )}

          {tab === 'attendance' && (
            <div className="flex flex-col gap-lg">
              <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
                <div className="flex items-center gap-lg">
                  <div>
                    <span className="text-label-sm text-light-on-surface-secondary block">
                      Present Days
                    </span>
                    <span className="font-headline text-headline-md text-success-text tabular-nums">
                      {data.attendanceSummary.presentDays}
                    </span>
                  </div>
                  <div>
                    <span className="text-label-sm text-light-on-surface-secondary block">
                      Absent Days
                    </span>
                    <span className="font-headline text-headline-md text-danger-text tabular-nums">
                      {data.attendanceSummary.absentDays}
                    </span>
                  </div>
                  <div>
                    <span className="text-label-sm text-light-on-surface-secondary block">
                      Rate
                    </span>
                    <span className="font-headline text-headline-md tabular-nums">
                      {data.attendanceSummary.rate}%
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-sm">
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
                </div>
              </Card>
              <Card className="overflow-hidden">
                <SerialNumberTable className="w-full text-left border-collapse">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Date</th>
                      <th className="px-lg py-md text-label-md">Office In</th>
                      <th className="px-lg py-md text-label-md">Office Out</th>
                      <th className="px-lg py-md text-label-md">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginateItems(data.attendance, attPage).items.map((a) => (
                      <tr key={a.id}>
                        <td className="px-lg py-md tabular-nums">{formatDate(a.workDate)}</td>
                        <td className="px-lg py-md tabular-nums">
                          {a.status === 'Present' ? formatTime12Hour(a.officeInTime) : '—'}
                        </td>
                        <td className="px-lg py-md tabular-nums">
                          {a.status === 'Present' ? formatTime12Hour(a.officeOutTime) : '—'}
                        </td>
                        <td className="px-lg py-md">
                          <Badge variant={a.status === 'Present' ? 'success' : 'danger'}>
                            {a.source === 'LEAVE_SYNC' ? 'Absent (Leave)' : a.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {data.attendance.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                          No attendance records for this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
                <PaginationBar
                  page={attPage}
                  totalRecords={data.attendance.length}
                  onPageChange={setAttPage}
                  itemLabel="attendance records"
                />
              </Card>
            </div>
          )}

          {tab === 'leave' && (
            <Card className="overflow-hidden">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Leave Date</th>
                    <th className="px-lg py-md text-label-md">Submitted Date</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                    <th className="px-lg py-md text-label-md">Attendance Sync</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {paginateItems(data.leaves, leavePage).items.map((l) => (
                    <tr key={l.id}>
                      <td className="px-lg py-md tabular-nums">{formatDate(l.leaveDate)}</td>
                      <td className="px-lg py-md tabular-nums">{formatDate(l.submittedDate)}</td>
                      <td className="px-lg py-md">
                        <Badge variant={l.status === 'ACTIVE' ? 'danger' : 'info'}>
                          {l.status === 'ACTIVE' ? 'Active Leave' : 'Revoked'}
                        </Badge>
                      </td>
                      <td className="px-lg py-md text-body-sm text-light-on-surface-secondary">
                        {l.status === 'ACTIVE' ? 'Marked Absent' : 'Leave Sync Cleared'}
                      </td>
                    </tr>
                  ))}
                  {data.leaves.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                        No leave history found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
              <PaginationBar
                page={leavePage}
                totalRecords={data.leaves.length}
                onPageChange={setLeavePage}
                itemLabel="leave records"
              />
            </Card>
          )}

          {tab === 'salary' && (
            <Card className="overflow-hidden">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Month / Year</th>
                    <th className="px-lg py-md text-label-md text-right">Base Salary</th>
                    <th className="px-lg py-md text-label-md text-right">Paid Amount</th>
                    <th className="px-lg py-md text-label-md text-right">Current Month Balance</th>
                    <th className="px-lg py-md text-label-md text-right">Previous Balance</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {paginateItems(data.salaries, salaryPage).items.map((s) => (
                    <tr key={s.id}>
                      <td className="px-lg py-md">
                        {new Date(2026, s.month - 1, 1).toLocaleString('en-US', { month: 'long' })}{' '}
                        {s.year}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(s.baseSalary)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(s.paidAmount)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(s.currentMonthBalance)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(s.previousBalance)}
                      </td>
                      <td className="px-lg py-md">
                        <Badge
                          variant={
                            s.status === 'Paid'
                              ? 'success'
                              : s.status === 'Partial'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {s.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {data.salaries.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                        No salary records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
              <PaginationBar
                page={salaryPage}
                totalRecords={data.salaries.length}
                onPageChange={setSalaryPage}
                itemLabel="salary records"
              />
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
