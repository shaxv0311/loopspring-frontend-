import type { Role } from '../types/auth';

export interface NavItem {
  label: string;
  to: string;
  icon: string;
  accent?: 'office' | 'sales' | 'project' | 'default';
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export function getRoleHomeRoute(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/dashboard/admin';
    case 'SALES_MANAGER':
      return '/dashboard/sales';
    case 'SALES_EXECUTIVE':
      return '/dashboard/sales-executive';
    case 'DEVELOPER':
      return '/dashboard/developer';
  }
}

export function getRoleSubtitle(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return 'Admin Portal';
    case 'SALES_MANAGER':
      return 'Sales Workspace';
    case 'SALES_EXECUTIVE':
      return 'Field Executive';
    case 'DEVELOPER':
      return 'Developer Workspace';
  }
}

export function getNavigationForRole(role: Role): NavSection[] {
  if (role === 'ADMIN') {
    return [
      {
        items: [{ label: 'Dashboard', to: '/dashboard/admin', icon: 'dashboard' }],
      },
      {
        title: 'Office Management',
        items: [
          { label: 'Employees', to: '/office/employees', icon: 'groups', accent: 'office' },
          { label: 'Attendance', to: '/office/attendance', icon: 'event_available', accent: 'office' },
          { label: 'Leave Management', to: '/office/leaves', icon: 'event_busy', accent: 'office' },
          { label: 'Salary Management', to: '/office/salaries', icon: 'payments', accent: 'office' },
        ],
      },
      {
        title: 'Sales Management',
        items: [
          { label: 'Shop Profiles', to: '/sales/shops', icon: 'storefront', accent: 'sales' },
          { label: 'Daily Assignments', to: '/sales/assignments', icon: 'assignment', accent: 'sales' },
          { label: 'Sales Executives', to: '/sales/executives', icon: 'badge', accent: 'sales' },
          { label: 'Executive-Added Shops', to: '/sales/executive-shops', icon: 'add_business', accent: 'sales' },
          { label: 'Sales History', to: '/sales/history', icon: 'history', accent: 'sales' },
          { label: 'Quotation Maker', to: '/sales/quotations', icon: 'request_quote', accent: 'sales' },
        ],
      },
      {
        title: 'Project Management',
        items: [
          { label: 'On Hold Projects', to: '/projects/on-hold', icon: 'pause_circle', accent: 'project' },
          { label: 'On Development', to: '/projects/active', icon: 'code_blocks', accent: 'project' },
          { label: 'Project History', to: '/projects/history', icon: 'folder_check', accent: 'project' },
        ],
      },
      {
        title: 'System',
        items: [
          { label: 'Reports', to: '/reports', icon: 'bar_chart' },
          { label: 'Settings', to: '/settings', icon: 'settings' },
        ],
      },
    ];
  }

  if (role === 'SALES_MANAGER') {
    return [
      {
        title: 'Sales Management',
        items: [
          { label: 'Sales Dashboard', to: '/dashboard/sales', icon: 'dashboard', accent: 'sales' },
          { label: 'Shop Profiles', to: '/sales/shops', icon: 'storefront', accent: 'sales' },
          { label: 'Daily Assignments', to: '/sales/assignments', icon: 'assignment', accent: 'sales' },
          { label: 'Sales Executives', to: '/sales/executives', icon: 'badge', accent: 'sales' },
          { label: 'Executive-Added Shops', to: '/sales/executive-shops', icon: 'add_business', accent: 'sales' },
          { label: 'Sales History', to: '/sales/history', icon: 'history', accent: 'sales' },
          { label: 'Quotation Maker', to: '/sales/quotations', icon: 'request_quote', accent: 'sales' },
        ],
      },
      {
        title: 'My HR',
        items: [
          { label: 'My Attendance', to: '/my/attendance', icon: 'event_available', accent: 'office' },
          { label: 'My Leave', to: '/my/leaves', icon: 'event_busy', accent: 'office' },
          { label: 'My Salary', to: '/my/salaries', icon: 'payments', accent: 'office' },
        ],
      },
      {
        title: 'Account',
        items: [{ label: 'Settings', to: '/settings', icon: 'settings' }],
      },
    ];
  }

  if (role === 'SALES_EXECUTIVE') {
    return [
      {
        title: 'Sales Field',
        items: [
          { label: 'Sales Dashboard', to: '/dashboard/sales-executive', icon: 'dashboard', accent: 'sales' },
          { label: "Today's Assignments", to: '/sales/my-assignments', icon: 'assignment', accent: 'sales' },
          { label: 'Carried Over Shops', to: '/sales/carried-over', icon: 'schedule_send', accent: 'sales' },
          { label: 'Submit New Shop', to: '/sales/submit-shop', icon: 'add_business', accent: 'sales' },
          { label: 'My Submitted Shops', to: '/sales/my-submitted-shops', icon: 'fact_check', accent: 'sales' },
          { label: 'Visit History', to: '/sales/visit-history', icon: 'history', accent: 'sales' },
        ],
      },
      {
        title: 'My HR',
        items: [
          { label: 'My Attendance', to: '/my/attendance', icon: 'event_available', accent: 'office' },
          { label: 'My Leave', to: '/my/leaves', icon: 'event_busy', accent: 'office' },
          { label: 'My Salary', to: '/my/salaries', icon: 'payments', accent: 'office' },
        ],
      },
      {
        title: 'Account',
        items: [{ label: 'Settings', to: '/settings', icon: 'settings' }],
      },
    ];
  }

  // DEVELOPER
  return [
    {
      title: 'Projects',
      items: [
        { label: 'Developer Dashboard', to: '/dashboard/developer', icon: 'dashboard', accent: 'project' },
        { label: 'Assigned Projects', to: '/projects/active', icon: 'folder_shared', accent: 'project' },
        { label: 'Assigned Tasks', to: '/projects/my-tasks', icon: 'assignment_ind', accent: 'project' },
      ],
    },
    {
      title: 'My HR',
      items: [
        { label: 'My Attendance', to: '/my/attendance', icon: 'event_available', accent: 'office' },
        { label: 'My Leave', to: '/my/leaves', icon: 'event_busy', accent: 'office' },
        { label: 'My Salary', to: '/my/salaries', icon: 'payments', accent: 'office' },
      ],
    },
    {
      title: 'Account',
      items: [{ label: 'Settings', to: '/settings', icon: 'settings' }],
    },
  ];
}
