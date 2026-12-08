import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';

export function MySalaryPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['my', 'salaries', page],
    queryFn: () =>
      apiRequest<{
        items: Array<{
          id: string;
          month: number;
          year: number;
          baseSalary: string;
          paidAmount: string;
          currentMonthBalance: string;
          previousBalance: string;
          status: 'Paid' | 'Unpaid' | 'Partial';
        }>;
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/my/salaries?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  return (
    <AppShell breadcrumbs={['My HR', 'My Salary']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">My Salary History (Read-Only)</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Monthly salary records showing Current Month Balance and Previous Balance separately.
        </p>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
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
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td className="px-lg py-md">
                    {new Date(2026, row.month - 1, 1).toLocaleString('en-US', { month: 'long' })}{' '}
                    {row.year}
                  </td>
                  <td className="px-lg py-md text-right tabular-nums">
                    {formatCurrencyINR(row.baseSalary)}
                  </td>
                  <td className="px-lg py-md text-right tabular-nums">
                    {formatCurrencyINR(row.paidAmount)}
                  </td>
                  <td className="px-lg py-md text-right tabular-nums">
                    {formatCurrencyINR(row.currentMonthBalance)}
                  </td>
                  <td className="px-lg py-md text-right tabular-nums">
                    {formatCurrencyINR(row.previousBalance)}
                  </td>
                  <td className="px-lg py-md">
                    <Badge
                      variant={
                        row.status === 'Paid'
                          ? 'success'
                          : row.status === 'Partial'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {row.status}
                    </Badge>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary">
                    No salary records posted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </SerialNumberTable>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="salary records"
          />
        </Card>
      )}
    </AppShell>
  );
}
