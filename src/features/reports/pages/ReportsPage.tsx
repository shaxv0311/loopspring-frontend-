import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiDownloadBinary, apiRequest } from '../../../lib/api-client';
import { useReportYears } from '../../../lib/use-available-years';
import { formatCurrencyINR, formatDate } from '../../../lib/formatters';
import { saveBinaryFile } from '../../../lib/platform/files';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge, getShopStatusBadgeVariant } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';

type ReportCategory = 'projects' | 'attendance' | 'salaries' | 'sales';

export function ReportsPage() {
  const now = new Date();
  const [category, setCategory] = useState<ReportCategory>('projects');
  const availableYears = useReportYears(category);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [category, month, year, search]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['reports', category, month, year, search, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        month: String(month),
        year: String(year),
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      return apiRequest<{
        items: Array<Record<string, unknown>>;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/reports/${category}?${qs.toString()}`);
    },
  });

  const handleExport = async () => {
    const qs = new URLSearchParams({
      category,
      month: String(month),
      year: String(year),
    });
    if (search.trim()) qs.set('search', search.trim());
    const bytes = await apiDownloadBinary(`/reports/export?${qs.toString()}`);
    await saveBinaryFile({
      bytes,
      defaultFilename: `${category}-report-${year}-${month}.csv`,
      mimeType: 'text/csv;charset=utf-8',
      filterName: 'CSV Report',
      extensions: ['csv'],
    });
  };

  const items = data?.items ?? [];

  return (
    <AppShell breadcrumbs={['Reports']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">Enterprise Reports</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Consolidated Attendance, Salary, Sales, and Project analytics with Month/Year filtering
            and CSV export.
          </p>
        </div>
        <Button icon="download" onClick={() => void handleExport()}>
          Export CSV Report
        </Button>
      </div>

      <div className="border-b border-light-border flex items-center gap-lg overflow-x-auto">
        {(
          [
            ['projects', 'Project Reports'],
            ['attendance', 'Attendance Reports'],
            ['salaries', 'Salary Reports'],
            ['sales', 'Sales Reports'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCategory(k)}
            className={`pb-md font-label text-label-lg whitespace-nowrap ${
              category === k
                ? 'text-project-accent border-b-2 border-project-accent'
                : 'text-light-on-surface-secondary hover:text-light-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
        <input
          type="search"
          placeholder="Search records..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-72 rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated px-md py-sm text-body-md"
        />
        <div className="flex flex-wrap items-center gap-sm">
          <div className="w-36">
            <ResponsiveSelect
              ariaLabel="Report month"
              value={String(month)}
              onChange={(v) => setMonth(Number(v))}
              options={Array.from({ length: 12 }, (_, i) => ({
                value: String(i + 1),
                label: new Date(2026, i, 1).toLocaleString('en-US', { month: 'long' }),
              }))}
            />
          </div>
          <div className="w-28">
            <ResponsiveSelect
              ariaLabel="Report year"
              value={String(year)}
              onChange={(v) => setYear(Number(v))}
              options={availableYears.map((y) => ({
                value: String(y),
                label: String(y),
              }))}
            />
          </div>
        </div>
      </Card>

      {isLoading && <LoadingSkeleton rows={5} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            {category === 'projects' && (
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Developer</th>
                    <th className="px-lg py-md text-label-md text-right">Assigned Projects</th>
                    <th className="px-lg py-md text-label-md text-right">In Process</th>
                    <th className="px-lg py-md text-label-md text-right">Completed Tasks</th>
                    <th className="px-lg py-md text-label-md text-right">Primary Section</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {items.map((r) => (
                    <tr key={String(r.employeeId)}>
                      <td className="px-lg py-md font-medium">{String(r.developerName)}</td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {String(r.assignedProjects)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-project-accent">
                        {String(r.inProcess)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-success-text font-medium">
                        {String(r.completedTasks)}
                      </td>
                      <td className="px-lg py-md text-right">{String(r.primarySection)}</td>
                    </tr>
                  ))}
                </tbody>
              </SerialNumberTable>
            )}

            {category === 'attendance' && (
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Employee</th>
                    <th className="px-lg py-md text-label-md">Role</th>
                    <th className="px-lg py-md text-label-md text-right">Present Days</th>
                    <th className="px-lg py-md text-label-md text-right">Absent Days</th>
                    <th className="px-lg py-md text-label-md text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {items.map((r) => (
                    <tr key={String(r.employeeId)}>
                      <td className="px-lg py-md font-medium">{String(r.employeeName)}</td>
                      <td className="px-lg py-md">{String(r.role).replace('_', ' ')}</td>
                      <td className="px-lg py-md text-right tabular-nums text-success-text">
                        {String(r.presentDays)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums text-danger-text">
                        {String(r.absentDays)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums font-medium">
                        {String(r.attendanceRate)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SerialNumberTable>
            )}

            {category === 'salaries' && (
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Employee</th>
                    <th className="px-lg py-md text-label-md text-right">Base Salary</th>
                    <th className="px-lg py-md text-label-md text-right">Paid Amount</th>
                    <th className="px-lg py-md text-label-md text-right">Current Month Balance</th>
                    <th className="px-lg py-md text-label-md text-right">Previous Balance</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {items.map((r) => (
                    <tr key={String(r.employeeId)}>
                      <td className="px-lg py-md font-medium">{String(r.employeeName)}</td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(Number(r.baseSalary))}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(Number(r.paidAmount))}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(Number(r.currentMonthBalance))}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(Number(r.previousBalance))}
                      </td>
                      <td className="px-lg py-md">
                        <Badge
                          variant={
                            r.status === 'Paid'
                              ? 'success'
                              : r.status === 'Partial'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {String(r.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SerialNumberTable>
            )}

            {category === 'sales' && (
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                  <tr>
                    <th className="px-lg py-md text-label-md">Shop Name</th>
                    <th className="px-lg py-md text-label-md">Project</th>
                    <th className="px-lg py-md text-label-md">Spoken To</th>
                    <th className="px-lg py-md text-label-md">Status</th>
                    <th className="px-lg py-md text-label-md">Last Enquired</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border">
                  {items.map((r) => (
                    <tr key={String(r.id)}>
                      <td className="px-lg py-md font-medium">{String(r.shopName)}</td>
                      <td className="px-lg py-md">{String(r.projectName)}</td>
                      <td className="px-lg py-md">{String(r.spokenTo)}</td>
                      <td className="px-lg py-md">
                        <Badge variant={getShopStatusBadgeVariant(String(r.status))}>
                          {String(r.status)}
                        </Badge>
                      </td>
                      <td className="px-lg py-md tabular-nums">
                        {formatDate(r.lastEnquiredDate ? String(r.lastEnquiredDate) : null)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SerialNumberTable>
            )}
          </div>
          {items.length === 0 && (
            <div className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary border-t border-light-border">
              No report records found for this period.
            </div>
          )}
          <PaginationBar
            page={data?.page ?? page}
            pageSize={data?.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data?.totalRecords ?? items.length}
            totalPages={data?.totalPages}
            onPageChange={setPage}
            itemLabel="records"
          />
        </Card>
      )}
    </AppShell>
  );
}
