import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';

interface SalesExecDirectoryItem {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  territory: string | null;
  joinedDate: string;
  isActive: boolean;
}

export function SalesExecutivesPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'executives', page],
    queryFn: () =>
      apiRequest<{
        items: SalesExecDirectoryItem[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/sales/executives?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`),
  });

  return (
    <AppShell breadcrumbs={['Sales Management', 'Sales Executives']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Sales Executives Directory</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Field sales representatives and territories. Sensitive HR compensation and personal
          records remain restricted to Admin.
        </p>
      </div>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">ID</th>
                  <th className="px-lg py-md text-label-md">Executive Name</th>
                  <th className="px-lg py-md text-label-md">Email</th>
                  <th className="px-lg py-md text-label-md">Phone</th>
                  <th className="px-lg py-md text-label-md">Territory</th>
                  <th className="px-lg py-md text-label-md">Joined Date</th>
                  <th className="px-lg py-md text-label-md">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {data.items.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-lg py-md font-mono text-mono-sm">{ex.employeeCode}</td>
                    <td className="px-lg py-md font-medium">{ex.fullName}</td>
                    <td className="px-lg py-md text-light-on-surface-secondary">{ex.email}</td>
                    <td className="px-lg py-md tabular-nums">{ex.phone}</td>
                    <td className="px-lg py-md">{ex.territory || 'Unassigned'}</td>
                    <td className="px-lg py-md tabular-nums">{formatDate(ex.joinedDate)}</td>
                    <td className="px-lg py-md">
                      <Badge variant={ex.isActive ? 'success' : 'danger'}>
                        {ex.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="executives"
          />
        </Card>
      )}
    </AppShell>
  );
}
