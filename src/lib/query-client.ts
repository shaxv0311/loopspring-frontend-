import { QueryClient } from '@tanstack/react-query';
import { env } from '../config/env';

export const AUTO_REFRESH_INTERVAL_MS: number | false =
  env.API_AUTO_REFRESH_INTERVAL_MS > 0 ? env.API_AUTO_REFRESH_INTERVAL_MS : false;

export const defaultQueryOptions = {
  staleTime: env.API_COOLDOWN_MS, // Default 30s request cooldown
  gcTime: 5 * 60_000,
  refetchOnMount: true,
  refetchOnWindowFocus: true,
  refetchInterval: AUTO_REFRESH_INTERVAL_MS, // Default 60s background refresh on active views
  refetchIntervalInBackground: false, // Pause polling when browser tab is hidden
  retry: 1,
} as const;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { ...defaultQueryOptions },
  },
});
