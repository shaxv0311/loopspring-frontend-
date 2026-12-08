import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './api-client';

interface AvailableYearsResponse {
  currentYear: number;
  attendance: number[];
  salaries: number[];
  salesHistory: number[];
  projectHistory: number[];
  quotations: number[];
  executiveShops: number[];
  reports: {
    attendance: number[];
    salaries: number[];
    sales: number[];
    projects: number[];
  };
}

export type YearScope = Exclude<keyof AvailableYearsResponse, 'currentYear' | 'reports'>;

export function useAvailableYears(scope: YearScope): number[] {
  const query = useQuery({
    queryKey: ['metadata', 'years'],
    queryFn: () => apiRequest<AvailableYearsResponse>('/metadata/years'),
    refetchOnMount: 'always',
  });
  const years = query.data?.[scope] ?? [];
  return years.length > 0 ? years : [new Date().getFullYear()];
}

export function useReportYears(category: keyof AvailableYearsResponse['reports']): number[] {
  const query = useQuery({
    queryKey: ['metadata', 'years'],
    queryFn: () => apiRequest<AvailableYearsResponse>('/metadata/years'),
    refetchOnMount: 'always',
  });
  const years = query.data?.reports[category] ?? [];
  return years.length > 0 ? years : [new Date().getFullYear()];
}
