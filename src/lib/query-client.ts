import { QueryClient } from '@tanstack/react-query';

export const defaultQueryOptions = {
  // Page navigation should refresh cached records when their query mounts again.
  staleTime: 0,
  gcTime: 5 * 60_000,
  refetchOnMount: 'always',
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: 1,
} as const;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { ...defaultQueryOptions },
  },
});
