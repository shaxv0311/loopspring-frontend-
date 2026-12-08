import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatDate, formatTime12Hour } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Card, KpiCard } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';

export function MyAttendancePage() {
  const availableYears = useAvailableYears('attendance');
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [month, year]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['my', 'attendance', month, year, page],
    queryFn: () =>
      apiRequest<{
        summary: { presentDays: number; absentDays: number; attendanceRate: number };
        logs: Array<{
          id: string;
          workDate: string;
          officeInTime: string | null;
          officeOutTime: string | null;
          status: 'Present' | 'Absent';
          source: string;
        }>;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/my/attendance?month=${month}&year=${year}&page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  return (
    <AppShell breadcrumbs={['My HR', 'My Attendance']}>
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">My Attendance (Read-Only)</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Attendance records are recorded and managed exclusively by Admin.
          </p>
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
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-lg">
            <KpiCard
              label="Present Days"
              value={data.summary.presentDays}
              icon="check_circle"
              accentClass="bg-success-light text-success-text"
              valueClass="text-success-text"
            />
            <KpiCard
              label="Absent Days"
              value={data.summary.absentDays}
              icon="cancel"
              accentClass="bg-danger-light text-danger-text"
              valueClass="text-danger-text"
            />
            <KpiCard label="Attendance Rate" value={`${data.summary.attendanceRate}%`} icon="percent" />
          </section>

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
                {data.logs.map((row) => (
                  <tr key={row.id}>
                    <td className="px-lg py-md tabular-nums">{formatDate(row.workDate)}</td>
                    <td className="px-lg py-md tabular-nums">
                      {row.status === 'Present' ? formatTime12Hour(row.officeInTime) : '—'}
                    </td>
                    <td className="px-lg py-md tabular-nums">
                      {row.status === 'Present' ? formatTime12Hour(row.officeOutTime) : '—'}
                    </td>
                    <td className="px-lg py-md">
                      <Badge variant={row.status === 'Present' ? 'success' : 'danger'}>
                        {row.source === 'LEAVE_SYNC' ? 'Absent (Leave)' : row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {data.logs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                      No attendance logs for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
            <PaginationBar
              page={data.page ?? page}
              pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
              totalRecords={data.totalRecords ?? data.logs.length}
              totalPages={data.totalPages}
              onPageChange={setPage}
              itemLabel="logs"
            />
          </Card>
        </>
      )}
    </AppShell>
  );
}
