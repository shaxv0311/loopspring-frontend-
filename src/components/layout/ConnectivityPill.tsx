import { useUiStore } from '../../stores/ui.store';
import { checkBackendHealth } from '../../lib/platform/network';

export function ConnectivityPill() {
  const { isOnline, isApiConnected } = useUiStore();

  return (
    <button
      type="button"
      onClick={() => void checkBackendHealth()}
      title="Click to verify backend connection"
      className="hidden xl:flex items-center gap-sm px-md py-xs rounded-full bg-light-elevated dark:bg-dark-elevated border border-light-border dark:border-dark-border"
    >
      <span
        className={`inline-flex items-center gap-xs text-label-sm ${
          isOnline ? 'text-success-text dark:text-success' : 'text-danger-text dark:text-danger'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${isOnline ? 'bg-success' : 'bg-danger'}`}
          aria-hidden="true"
        />
        {isOnline ? 'Online' : 'Offline'}
      </span>
      <span className="text-light-border dark:text-dark-border">|</span>
      <span
        className={`inline-flex items-center gap-xs text-label-sm ${
          isApiConnected
            ? 'text-success-text dark:text-success'
            : 'text-danger-text dark:text-danger'
        }`}
      >
        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
          {isApiConnected ? 'dns' : 'cloud_off'}
        </span>
        {isApiConnected ? 'API Connected' : 'API Unavailable'}
      </span>
    </button>
  );
}
