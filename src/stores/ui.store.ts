import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiState {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  isOnline: boolean;
  isApiConnected: boolean;
  apiBaseUrlOverride: string | null;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setConnectivity: (online: boolean, apiConnected: boolean) => void;
  setApiBaseUrlOverride: (url: string | null) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      isApiConnected: true,
      apiBaseUrlOverride: null,
      toggleTheme: () => {
        const next = get().theme === 'light' ? 'dark' : 'light';
        document.documentElement.classList.toggle('dark', next === 'dark');
        set({ theme: next });
      },
      setTheme: (theme) => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
        set({ theme });
      },
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      setConnectivity: (isOnline, isApiConnected) => set({ isOnline, isApiConnected }),
      setApiBaseUrlOverride: (apiBaseUrlOverride) => set({ apiBaseUrlOverride }),
    }),
    {
      name: 'loopspring-ui',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        apiBaseUrlOverride: state.apiBaseUrlOverride,
      }),
    }
  )
);
