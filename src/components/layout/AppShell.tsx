import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { getNavigationForRole, getRoleHomeRoute, getRoleSubtitle } from '../../config/navigation';
import { apiRequest } from '../../lib/api-client';
import { getInitials } from '../../lib/formatters';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { Role } from '../../types/auth';
import { LoopSpringLogo } from '../ui/LoopSpringLogo';
import { ConnectivityPill } from './ConnectivityPill';

interface PersistentShellContextValue {
  insidePersistentLayout: boolean;
  setBreadcrumbs: (breadcrumbs: string[]) => void;
}

interface ShellHistoryEntry {
  key: string;
  index: number | null;
}

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function getParentRoute(pathname: string, role: Role): string {
  const normalizedPath = normalizePathname(pathname);
  const mainRoutes = getNavigationForRole(role).flatMap((section) =>
    section.items.map((item) => normalizePathname(item.to))
  );
  const parentRoute = mainRoutes
    .filter((route) => normalizedPath.startsWith(`${route}/`))
    .sort((left, right) => right.length - left.length)[0];

  if (parentRoute) return parentRoute;
  if (normalizedPath.startsWith('/projects/')) return '/projects/active';
  return getRoleHomeRoute(role);
}

const PersistentShellContext = createContext<PersistentShellContextValue>({
  insidePersistentLayout: false,
  setBreadcrumbs: () => {},
});

function ShellFrame({
  breadcrumbs,
  children,
}: {
  breadcrumbs: string[];
  children: ReactNode;
}) {
  const { user, clearSession } = useAuthStore();
  const { sidebarCollapsed, mobileMenuOpen, toggleSidebar, setMobileMenuOpen, toggleTheme } =
    useUiStore();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileContainerRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const shellHistoryRef = useRef<Map<number, ShellHistoryEntry>>(new Map());
  const currentShellIndexRef = useRef(0);
  const prevPathnameRef = useRef<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [isRefreshingPage, setIsRefreshingPage] = useState(false);
  const [refreshFeedback, setRefreshFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const refreshInProgressRef = useRef(false);

  const handleRefreshPage = async () => {
    if (refreshInProgressRef.current) return;

    const activeQueries = queryClient
      .getQueryCache()
      .findAll({ type: 'active' })
      .filter((query) => !query.isDisabled());

    refreshInProgressRef.current = true;
    setIsRefreshingPage(true);
    setRefreshFeedback(null);
    try {
      if (activeQueries.length === 0) {
        setRefreshFeedback({ type: 'success', message: 'There is no page data to refresh.' });
      } else {
        await queryClient.refetchQueries(
          { type: 'active' },
          { cancelRefetch: false }
        );
        if (activeQueries.some((query) => query.state.status === 'error')) {
          setRefreshFeedback({ type: 'error', message: 'Refresh failed. Please try again.' });
        } else {
          setRefreshFeedback({ type: 'success', message: 'Page data refreshed.' });
        }
      }
    } catch {
      setRefreshFeedback({ type: 'error', message: 'Refresh failed. Please try again.' });
    } finally {
      refreshInProgressRef.current = false;
      setIsRefreshingPage(false);
    }
  };

  useEffect(() => {
    setRefreshFeedback(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!refreshFeedback) return;
    const timer = window.setTimeout(() => setRefreshFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [refreshFeedback]);
  useLayoutEffect(() => {
    const shellHistory = shellHistoryRef.current;
    if (shellHistory.size === 0) {
      currentShellIndexRef.current = 0;
      shellHistory.set(0, { key: location.key, index: 0 });
    } else if (navigationType === 'POP') {
      const matchingEntry = [...shellHistory.entries()].find(([, entry]) => entry.key === location.key);
      if (matchingEntry) currentShellIndexRef.current = matchingEntry[0];
    } else if (navigationType === 'REPLACE') {
      shellHistory.set(currentShellIndexRef.current, {
        key: location.key,
        index: currentShellIndexRef.current,
      });
    } else {
      const nextIndex = currentShellIndexRef.current + 1;
      for (const index of shellHistory.keys()) {
        if (index >= nextIndex) shellHistory.delete(index);
      }
      currentShellIndexRef.current = nextIndex;
      shellHistory.set(nextIndex, { key: location.key, index: nextIndex });
    }

    const mainEl = mainScrollRef.current;
    if (!mainEl) return;

    const prevPathname = prevPathnameRef.current;
    prevPathnameRef.current = location.pathname;

    if (prevPathname !== null && prevPathname === location.pathname) {
      return;
    }

    if (navigationType === 'POP') {
      const saved = scrollPositionsRef.current.get(location.key);
      mainEl.scrollTop = saved ?? 0;
    } else {
      mainEl.scrollTop = 0;
    }
  }, [location.pathname, location.key, navigationType]);

  // Preserve sidebar scroll position when clicking bottom menu items;
  // scroll ONLY as much as necessary if the newly active link is outside visible sidebar viewport.
  useEffect(() => {
    const sidebarEl = sidebarRef.current;
    if (!sidebarEl || sidebarEl.clientHeight === 0) return;
    const activeEl = sidebarEl.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!activeEl || activeEl.offsetHeight === 0) return;

    const elTop = activeEl.offsetTop;
    const elBottom = elTop + activeEl.offsetHeight;
    const viewTop = sidebarEl.scrollTop;
    const viewBottom = viewTop + sidebarEl.clientHeight;

    if (elTop < viewTop) {
      sidebarEl.scrollTop = Math.max(0, elTop - 8);
    } else if (elBottom > viewBottom) {
      sidebarEl.scrollTop = Math.max(0, elBottom - sidebarEl.clientHeight + 8);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (profileContainerRef.current && !profileContainerRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [profileMenuOpen]);

  if (!user) return null;

  const sections = getNavigationForRole(user.role);
  const normalizedPathname = normalizePathname(location.pathname);
  const mainNavigationPaths = sections.flatMap((section) =>
    section.items.map((item) => normalizePathname(item.to))
  );
  const isMainNavigationPage =
    normalizedPathname === normalizePathname(getRoleHomeRoute(user.role)) ||
    mainNavigationPaths.includes(normalizedPathname);
  const handleBack = () => {
    if (shellHistoryRef.current.has(currentShellIndexRef.current - 1)) {
      navigate(-1);
      return;
    }
    navigate(getParentRoute(location.pathname, user.role));
  };
  const initials = getInitials(user.fullName);

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    clearSession(null);
    navigate('/login', { replace: true });
  };

  const roleBadgeBg =
    user.role === 'SALES_MANAGER' || user.role === 'SALES_EXECUTIVE'
      ? 'bg-sales-text'
      : user.role === 'DEVELOPER'
        ? 'bg-project-accent'
        : 'bg-light-primary';

  return (
    <div className="h-screen w-full overflow-hidden flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-light-on-surface/50 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar (Independent vertical scroll; White theme in light mode, Dark sidebar in dark mode) */}
      <aside
        ref={sidebarRef}
        data-testid="app-sidebar"
        className={`${
          mobileMenuOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden lg:flex'
        } ${
          sidebarCollapsed ? 'lg:w-20' : 'w-64'
        } ls-sidebar-scroll shrink-0 h-screen overflow-y-auto overflow-x-hidden bg-white dark:bg-dark-sidebar text-slate-800 dark:text-slate-100 border-r border-light-border dark:border-dark-border flex-col justify-between transition-all duration-surface-enter`}
      >
        <div className="flex flex-col flex-1 min-w-0">
          <div className="h-16 px-lg flex items-center justify-between border-b border-light-border dark:border-dark-border shrink-0 sticky top-0 bg-white dark:bg-dark-sidebar z-10">
            <div className="flex items-center gap-md overflow-hidden">
              <div
                className={`w-8 h-8 rounded ${roleBadgeBg} text-white flex items-center justify-center shrink-0`}
              >
                <LoopSpringLogo className="w-5 h-5" />
              </div>
              {!sidebarCollapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-headline-sm text-slate-900 dark:text-white truncate">
                    LoopSpring
                  </span>
                  <span className="font-label text-label-sm text-slate-500 dark:text-slate-400 truncate">
                    {getRoleSubtitle(user.role)}
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              className="hidden lg:inline-flex text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 p-xs rounded transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {sidebarCollapsed ? 'menu' : 'menu_open'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden inline-flex text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 p-xs rounded transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <nav className="p-md flex flex-col gap-xs" aria-label="Main navigation">
            {sections.map((section, idx) => (
              <div key={idx} className="flex flex-col gap-xs">
                {section.title && !sidebarCollapsed && (
                  <div className="pt-md pb-xs px-md">
                    <span className="font-label text-label-sm text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      {section.title}
                    </span>
                  </div>
                )}
                {section.items.map((item) => {
                  const isNestedProjectDetails =
                    item.to === '/projects/active' &&
                    location.pathname.startsWith('/projects/') &&
                    !['/projects/on-hold', '/projects/history', '/projects/my-tasks'].includes(
                      location.pathname
                    );

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={({ isActive }) => {
                        const active = isActive || isNestedProjectDetails;
                        return `group flex items-center gap-md px-md py-sm rounded-md transition-colors duration-state-change ${
                          active
                            ? 'bg-[#2563EB] text-white shadow-sm'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-[#EFF6FF] hover:text-[#2563EB] dark:hover:bg-slate-800 dark:hover:text-blue-400'
                        }`;
                      }}
                    >
                      {({ isActive }) => {
                        const active = isActive || isNestedProjectDetails;
                        return (
                          <>
                            <span
                              className={`material-symbols-outlined text-[20px] shrink-0 transition-colors ${
                                active
                                  ? 'text-white'
                                  : 'text-slate-500 dark:text-slate-400 group-hover:text-[#2563EB] dark:group-hover:text-blue-400'
                              }`}
                              aria-hidden="true"
                            >
                              {item.icon}
                            </span>
                            {!sidebarCollapsed && (
                              <span className="font-label text-label-lg truncate">{item.label}</span>
                            )}
                          </>
                        );
                      }}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="p-md border-t border-light-border dark:border-dark-border flex items-center justify-between gap-sm shrink-0 sticky bottom-0 bg-white dark:bg-dark-sidebar z-10">
          <div className="flex items-center gap-md min-w-0">
            <div
              className={`w-9 h-9 rounded-full ${roleBadgeBg} text-white flex items-center justify-center font-label text-label-md shrink-0`}
            >
              {initials}
            </div>
            {!sidebarCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-label text-label-md text-slate-900 dark:text-white truncate">
                  {user.fullName}
                </span>
                <span className="font-body text-body-sm text-slate-500 dark:text-slate-400 truncate">
                  {user.role.replace('_', ' ')}
                </span>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign Out"
              aria-label="Sign out"
              className="text-slate-500 hover:text-danger-text dark:text-slate-400 dark:hover:text-danger p-xs rounded transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace (Fixed header + independent vertical scrollable content outlet) */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <header className="h-16 shrink-0 bg-light-card dark:bg-dark-card border-b border-light-border dark:border-dark-border px-lg lg:px-xl flex items-center justify-between gap-md z-20">
          <div className="flex items-center gap-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card hover:bg-light-elevated text-light-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-xs text-body-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary truncate"
            >
              <span>LoopSpring</span>
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="inline-flex items-center gap-xs truncate">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    chevron_right
                  </span>
                  <span
                    className={
                      i === breadcrumbs.length - 1
                        ? 'text-light-on-surface dark:text-dark-on-surface font-medium truncate'
                        : 'truncate'
                    }
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div ref={profileContainerRef} className="flex items-center gap-sm md:gap-md shrink-0 relative">
            <button
              type="button"
              onClick={() => void handleRefreshPage()}
              disabled={isRefreshingPage}
              aria-label={isRefreshingPage ? 'Refreshing page data' : 'Refresh page data'}
              aria-busy={isRefreshingPage}
              title={isRefreshingPage ? 'Refreshing page data' : 'Refresh page data'}
              className="inline-flex items-center justify-center gap-xs h-9 px-sm rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card hover:bg-light-elevated dark:hover:bg-dark-elevated text-light-on-surface-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${isRefreshingPage ? 'animate-spin' : ''}`}
                aria-hidden="true"
              >
                {isRefreshingPage ? 'progress_activity' : 'refresh'}
              </span>
              <span className="hidden sm:inline text-label-sm">
                {isRefreshingPage ? 'Refreshing' : 'Refresh'}
              </span>
            </button>
            <ConnectivityPill />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch light or dark mode"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card hover:bg-light-elevated dark:hover:bg-dark-elevated text-light-on-surface-secondary"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                dark_mode
              </span>
            </button>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((p) => !p)}
              aria-label="User profile menu"
              className="flex items-center gap-xs pl-xs pr-sm py-xs rounded-full hover:bg-light-elevated dark:hover:bg-dark-elevated"
            >
              <div
                className={`w-8 h-8 rounded-full ${roleBadgeBg} text-light-on-primary flex items-center justify-center font-label text-label-md`}
              >
                {initials}
              </div>
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary">
                expand_more
              </span>
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 top-12 w-56 max-w-[calc(100vw-1rem)] bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg shadow-lg p-sm z-[60] flex flex-col gap-xs">
                <div className="px-md py-xs border-b border-light-border dark:border-dark-border">
                  <div className="font-label text-label-md truncate">{user.fullName}</div>
                  <div className="font-body text-body-sm text-light-on-surface-secondary truncate">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigate('/settings');
                  }}
                  className="text-left px-md py-sm rounded hover:bg-light-elevated dark:hover:bg-dark-elevated font-label text-label-md flex items-center gap-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">settings</span>
                  Settings & Profile
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="text-left px-md py-sm rounded hover:bg-danger-light text-danger-text font-label text-label-md flex items-center gap-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">logout</span>
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </header>

        {refreshFeedback && (
          <div
            role={refreshFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`fixed top-[4.5rem] right-4 z-[70] max-w-[calc(100vw-2rem)] rounded-md border px-md py-sm shadow-lg text-body-sm ${
              refreshFeedback.type === 'error'
                ? 'border-danger/40 bg-danger-light text-danger-text'
                : 'border-success/40 bg-success-light text-success-text'
            }`}
          >
            {refreshFeedback.message}
          </div>
        )}

        <main
          ref={mainScrollRef}
          data-testid="app-main-scroll"
          onScroll={(e) => {
            scrollPositionsRef.current.set(location.key, e.currentTarget.scrollTop);
          }}
          className="ls-main-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-lg lg:p-xl"
        >
          <div data-testid="app-main-content" className="flex min-h-max w-full flex-col gap-xl">
            {!isMainNavigationPage && normalizedPathname !== '/' && (
              <div className="-mb-md">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-sm rounded-md px-md py-sm text-label-md text-light-on-surface-secondary hover:bg-light-elevated dark:hover:bg-dark-elevated"
                  aria-label="Go back"
                >
                  <span className="material-symbols-outlined text-[20px]">arrow_back</span>
                  Back
                </button>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

/**
 * Persistent shell layout route so the sidebar and header remain mounted across all
 * route transitions without losing sidebar scroll position.
 */
export function PersistentShellLayout() {
  const [breadcrumbs, setBreadcrumbsState] = useState<string[]>(['Workspace']);

  const setBreadcrumbs = (next: string[]) => {
    setBreadcrumbsState((prev) =>
      prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next
    );
  };

  return (
    <PersistentShellContext.Provider value={{ insidePersistentLayout: true, setBreadcrumbs }}>
      <ShellFrame breadcrumbs={breadcrumbs}>
        <Outlet />
      </ShellFrame>
    </PersistentShellContext.Provider>
  );
}

export function AppShell({
  breadcrumbs,
  children,
}: {
  breadcrumbs: string[];
  children: ReactNode;
}) {
  const { insidePersistentLayout, setBreadcrumbs } = useContext(PersistentShellContext);

  useLayoutEffect(() => {
    if (insidePersistentLayout) {
      setBreadcrumbs(breadcrumbs);
    }
  }, [insidePersistentLayout, setBreadcrumbs, breadcrumbs]);

  if (insidePersistentLayout) {
    return <>{children}</>;
  }

  return <ShellFrame breadcrumbs={breadcrumbs}>{children}</ShellFrame>;
}
