import { getApiBaseUrl } from '../api-client';
import { useUiStore } from '../../stores/ui.store';

export async function checkBackendHealth(): Promise<boolean> {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${getApiBaseUrl()}/health`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    const ok = res.ok;
    useUiStore.getState().setConnectivity(online, ok);
    return ok;
  } catch {
    useUiStore.getState().setConnectivity(online, false);
    return false;
  }
}

export function startNetworkMonitor(): () => void {
  const handleOnline = () => {
    void checkBackendHealth();
  };
  const handleOffline = () => {
    useUiStore.getState().setConnectivity(false, false);
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  void checkBackendHealth();
  const timer = setInterval(() => {
    void checkBackendHealth();
  }, 30_000);

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    clearInterval(timer);
  };
}
