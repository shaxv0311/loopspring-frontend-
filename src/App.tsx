import { useEffect, useRef } from 'react';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/query-client';
import { startNetworkMonitor } from './lib/platform/network';
import { AppRouter } from './router';
import { useUiStore } from './stores/ui.store';

export function App() {
  const theme = useUiStore((s) => s.theme);
  const wasHiddenRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    return startNetworkMonitor();
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHiddenRef.current = true;
        focusManager.setFocused(false);
      } else if (document.visibilityState === 'visible') {
        focusManager.setFocused(true);
        if (wasHiddenRef.current) {
          wasHiddenRef.current = false;
          void queryClient.refetchQueries({ type: 'active' });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
    </QueryClientProvider>
  );
}
