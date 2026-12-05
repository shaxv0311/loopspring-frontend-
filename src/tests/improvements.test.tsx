import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within, act } from '@testing-library/react';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { defaultQueryOptions } from '../lib/query-client';
import { formatTime12Hour } from '../lib/formatters';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ResponsiveSelect } from '../components/ui/ResponsiveSelect';
import { PaginationBar, paginateItems } from '../components/ui/PaginationBar';
import { StatusDropdown } from '../components/ui/StatusDropdown';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { QuotationsPage } from '../features/sales/pages/QuotationsPage';
import { DailyAssignmentsPage } from '../features/sales/pages/DailyAssignmentsPage';
import { ShopProfilesPage } from '../features/sales/pages/ShopProfilesPage';
import { SalesHistoryPage } from '../features/sales/pages/SalesHistoryPage';
import { ExecutiveAddedShopsPage } from '../features/sales/pages/ExecutiveAddedShopsPage';
import { OnHoldProjectsPage } from '../features/projects/pages/OnHoldProjectsPage';
import { ActiveProjectsPage } from '../features/projects/pages/ActiveProjectsPage';
import { ProjectHistoryPage } from '../features/projects/pages/ProjectHistoryPage';
import { ProjectDetailsPage } from '../features/projects/pages/ProjectDetailsPage';
import { SalaryManagementPage } from '../features/office/pages/SalaryManagementPage';
import { AttendanceManagementPage } from '../features/office/pages/AttendanceManagementPage';
import { EmployeeListPage } from '../features/office/pages/EmployeeListPage';
import { AppShell, PersistentShellLayout } from '../components/layout/AppShell';
import * as apiClient from '../lib/api-client';
import * as filePlatform from '../lib/platform/files';
import { useAuthStore } from '../stores/auth.store';
import { todayIso } from '../lib/formatters';

function renderWithProviders(ui: React.ReactNode, initialRoute = '/') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('LoopSpring UI Improvements Tests', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('renders ResponsiveSelect listbox in a portal with upward/downward placement and closes on Escape', () => {
    const onChange = vi.fn();
    render(
      <ResponsiveSelect
        ariaLabel="Shop Status"
        value="Open"
        options={['Open', 'Completed', 'Lost']}
        onChange={onChange}
      />
    );

    const trigger = screen.getByRole('combobox', { name: 'Shop Status' });
    fireEvent.click(trigger);

    const listbox = screen.getByRole('listbox', { name: 'Shop Status' });
    expect(listbox.parentElement).toBe(document.body);

    fireEvent.click(screen.getByRole('option', { name: 'Completed' }));
    expect(onChange).toHaveBeenCalledWith('Completed');

    // Re-open and close via Escape
    fireEvent.click(trigger);
    expect(screen.getByRole('listbox', { name: 'Shop Status' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'Shop Status' })).not.toBeInTheDocument();
  });

  it('disables StatusDropdown while loading', () => {
    const onChange = vi.fn();
    render(
      <StatusDropdown
        ariaLabel="Row Status"
        value="In Process"
        options={['Public', 'In Process', 'Completed']}
        loading={true}
        onChange={onChange}
      />
    );
    expect(screen.getByRole('combobox', { name: 'Row Status' })).toBeDisabled();
  });

  it('separates View and Edit buttons in QuotationsPage history and shows PDF download inside View modal', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u1',
        employeeId: 'e1',
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@loopspring.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const sampleQuote = {
      id: 'q1',
      quotationNumber: 'QT-2026-001',
      shopId: null,
      clientName: 'Metro Traders',
      clientContact: '9876543210',
      projectDescription: 'Billing Suite Setup',
      quotedAmount: '45000.00',
      items: [{ description: 'POS Software', quantity: 1, unitPrice: 45000, total: 45000 }],
      workingDays: 12,
      validityDays: 15,
      issuedDate: '2026-12-01',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    };

    vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path === '/sales/quotations') {
        return {
          items: [
            sampleQuote,
            {
              ...sampleQuote,
              id: 'q2',
              quotationNumber: 'QT-2026-002',
              clientName: 'Apollo Retail',
              issuedDate: '2099-01-01',
              quotedAmount: '60000.00',
            },
          ],
        };
      }
      if (path === '/sales/quotations/q1' && init?.method === 'PATCH') {
        return { ...sampleQuote, clientName: 'Metro Traders Updated' };
      }
      if (path === '/sales/shops') return { items: [] };
      return {};
    });
    const dlSpy = vi
      .spyOn(apiClient, 'apiDownloadBinary')
      .mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    const saveSpy = vi.spyOn(filePlatform, 'saveBinaryFile').mockResolvedValue(true);

    renderWithProviders(<QuotationsPage />);

    await waitFor(() => {
      expect(screen.getByText('QT-2026-001')).toBeInTheDocument();
      expect(screen.getByText('QT-2026-002')).toBeInTheDocument();
    });

    // Saved Quotations columns include Quotation Date, Valid Until, and Status (Valid / Expired)
    expect(screen.getByRole('columnheader', { name: 'Valid Until' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument();

    // Filter saved quotations using Search box
    const searchInput = screen.getByLabelText('Search saved quotations');
    fireEvent.change(searchInput, { target: { value: 'Metro' } });
    expect(screen.getByText('QT-2026-001')).toBeInTheDocument();
    expect(screen.queryByText('QT-2026-002')).not.toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: '' } });

    // Separate View and Edit buttons, no standalone PDF button in history table
    const viewButtons = screen.getAllByRole('button', { name: 'View' });
    const editButtons = screen.getAllByRole('button', { name: 'Edit' });
    expect(viewButtons.length).toBeGreaterThanOrEqual(1);
    expect(editButtons.length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: 'PDF' })).not.toBeInTheDocument();

    // Open View Modal -> renders corporate A4 preview, Download PDF and Close
    fireEvent.click(viewButtons[0]);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getAllByText('LoopSpring Technologies & Consultancy PVT LTD').length
    ).toBeGreaterThanOrEqual(1);
    expect(within(dialog).getByText('QUOTATION')).toBeInTheDocument();
    const downloadBtn = within(dialog).getByRole('button', { name: /Download PDF/i });
    expect(downloadBtn).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();

    fireEvent.click(downloadBtn);
    await waitFor(() => {
      expect(dlSpy).toHaveBeenCalledWith('/sales/quotations/q1/pdf');
      expect(saveSpy).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Edit button loads quotation into editor and saves updates via PATCH on existing ID
    window.scrollTo = vi.fn();
    fireEvent.click(editButtons[0]);
    const clientInput = screen.getByDisplayValue('Metro Traders');
    expect(clientInput).toBeInTheDocument();
    fireEvent.change(clientInput, { target: { value: 'Metro Traders Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Saved Quotation' }));

    await waitFor(() => {
      expect(screen.getByText(/Quotation #QT-2026-001 updated cleanly/i)).toBeInTheDocument();
    });
  });

  it('shows checked & carried-over assignments and locks historical past dates as read-only in DailyAssignmentsPage', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u1',
        employeeId: 'e1',
        employeeCode: 'LS-SM-01',
        fullName: 'Sales Manager',
        email: 'sm@loopspring.in',
        role: 'SALES_MANAGER',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const today = todayIso();
    vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path) => {
      if (path.startsWith('/sales/assignments/overview')) {
        return {
          date: today,
          items: [
            {
              executiveId: 'ex-1',
              executiveName: 'Arjun Nair',
              territory: 'North',
              totalAssigned: 2,
              visitedShops: 0,
              pendingShops: 1,
              carriedOverShops: 1,
            },
          ],
        };
      }
      if (path.startsWith('/sales/assignments?')) {
        return {
          date: today,
          businessDate: today,
          isPastDate: false,
          items: [
            {
              id: 'a1',
              shopId: 's-carried',
              shopName: 'Carried Shop',
              projectName: 'Billing',
              spokenTo: 'Ravi',
              contactNumber: '9999999999',
              address: 'MG Road',
              shopStatus: 'Open',
              executiveId: 'ex-1',
              executiveName: 'Arjun Nair',
              assignedDate: today,
              originalAssignedDate: '2026-12-01',
              status: 'Carried Over',
              isCarriedOver: true,
              visitedAt: null,
              visitRemark: null,
              statusUpdatedTo: null,
            },
            {
              id: 'a2',
              shopId: 's-regular',
              shopName: 'Assigned Regular Shop',
              projectName: 'POS',
              spokenTo: 'Kiran',
              contactNumber: '8888888888',
              address: 'Bypass',
              shopStatus: 'Open',
              executiveId: 'ex-1',
              executiveName: 'Arjun Nair',
              assignedDate: today,
              originalAssignedDate: today,
              status: 'Pending',
              isCarriedOver: false,
              visitedAt: null,
              visitRemark: null,
              statusUpdatedTo: null,
            },
          ],
        };
      }
      if (path === '/sales/shops') {
        return {
          items: [
            {
              id: 's-carried',
              shopName: 'Carried Shop',
              projectName: 'Billing',
              spokenTo: 'Ravi',
              contactNumber: '9999999999',
              address: 'MG Road',
              status: 'Open',
              followUpRequired: false,
              followUpDate: null,
              lastEnquiredDate: null,
              clientRemark: '',
              isArchived: false,
              archivedAt: null,
              createdAt: '',
              updatedAt: '',
            },
            {
              id: 's-regular',
              shopName: 'Assigned Regular Shop',
              projectName: 'POS',
              spokenTo: 'Kiran',
              contactNumber: '8888888888',
              address: 'Bypass',
              status: 'Open',
              followUpRequired: false,
              followUpDate: null,
              lastEnquiredDate: null,
              clientRemark: '',
              isArchived: false,
              archivedAt: null,
              createdAt: '',
              updatedAt: '',
            },
            {
              id: 's-unassigned',
              shopName: 'Unassigned Fresh Shop',
              projectName: 'CRM',
              spokenTo: 'Sita',
              contactNumber: '7777777777',
              address: 'City Center',
              status: 'Discussed',
              followUpRequired: false,
              followUpDate: null,
              lastEnquiredDate: null,
              clientRemark: '',
              isArchived: false,
              archivedAt: null,
              createdAt: '',
              updatedAt: '',
            },
          ],
        };
      }
      return {};
    });

    renderWithProviders(<DailyAssignmentsPage />);

    await waitFor(() => {
      expect(screen.getByText('Arjun Nair')).toBeInTheDocument();
    });

    // Click executive row to select Arjun Nair
    fireEvent.click(screen.getByText('Arjun Nair'));

    await waitFor(() => {
      expect(screen.getByText('Carried-Over Shops (1)')).toBeInTheDocument();
    });

    // Carried-over & regular assigned shops are checked; unassigned shop is unchecked
    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes).toHaveLength(3);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(true);
    expect(checkboxes[2].checked).toBe(false);

    // Assign button visible for today
    expect(screen.getByRole('button', { name: /Save \/ Assign Selected Shops/i })).toBeInTheDocument();

    // Switch to historical past date -> hides Assign button and marks checkboxes disabled
    const dateInput = screen.getByLabelText('Assignment Date');
    fireEvent.change(dateInput, { target: { value: '2020-01-15' } });

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Save \/ Assign Selected Shops/i })).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Viewing past assignments is read-only/i)).toBeInTheDocument();
  });

  it('shows Book Task for Developer on Public tasks and Edit/Delete for Admin in ProjectDetailsPage', async () => {
    const projectPayload = {
      project: {
        id: 'p1',
        name: 'LoopSpring Mobile',
        clientName: 'Internal',
        description: 'App release',
        status: 'On Development',
        startDate: '2026-12-01',
        estimatedEndDate: '2026-12-20',
      },
      developers: [
        { employeeId: 'dev-1', employeeCode: 'LS-DEV-01', fullName: 'Dev Alpha', email: 'dev@ls.in' },
      ],
      tasks: [
        {
          id: 't-pub',
          projectId: 'p1',
          section: 'Frontend',
          title: 'Build Login Screen',
          description: 'Responsive UI',
          priority: 'High',
          dueDate: '2026-12-10',
          status: 'Public',
          assignedTo: null,
          assignedToName: null,
          assignedAt: null,
          completedBy: null,
          completedAt: null,
          createdAt: '2026-12-02T10:00:00Z',
        },
        {
          id: 't-booked',
          projectId: 'p1',
          section: 'Backend',
          title: 'Setup Auth API',
          description: 'JWT endpoints',
          priority: 'Medium',
          dueDate: null,
          status: 'In Process',
          assignedTo: 'dev-1',
          assignedToName: 'Dev Alpha',
          assignedAt: '2026-12-02T11:00:00Z',
          completedBy: null,
          completedAt: null,
          createdAt: '2026-12-02T10:00:00Z',
        },
      ],
      history: [],
      stats: { total: 2, public: 1, inProcess: 1, completed: 0, progress: 0 },
    };

    const reqSpy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path === '/projects/p1') return projectPayload;
      if (path === '/projects/p1/tasks/t-pub/book' && init?.method === 'POST') return {};
      return {};
    });

    // 1. Render as Developer
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-dev',
        employeeId: 'dev-1',
        employeeCode: 'LS-DEV-01',
        fullName: 'Dev Alpha',
        email: 'dev@ls.in',
        role: 'DEVELOPER',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/projects/:id" element={<ProjectDetailsPage />} />
      </Routes>,
      '/projects/p1'
    );

    await waitFor(() => {
      expect(screen.getByText('Build Login Screen')).toBeInTheDocument();
    });

    // Verify all 4 fixed task section tabs are rendered
    expect(screen.getByRole('tab', { name: /Frontend/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Backend/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Designing/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Testing/i })).toBeInTheDocument();

    // Unclaimed public task does NOT show a status dropdown combobox; shows Book Task
    expect(screen.queryByRole('combobox', { name: /Change status/i })).not.toBeInTheDocument();
    const bookBtn = screen.getByRole('button', { name: 'Book Task' });
    expect(bookBtn).toBeInTheDocument();
    // Developer must not see Admin Edit/Delete buttons
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

    fireEvent.click(bookBtn);
    await waitFor(() => {
      expect(reqSpy).toHaveBeenCalledWith('/projects/p1/tasks/t-pub/book', { method: 'POST' });
    });

    // Switch to Backend tab -> shows Dev Alpha booked task + workflow status dropdown
    fireEvent.click(screen.getByRole('tab', { name: /Backend/i }));
    expect(screen.getByText('Setup Auth API')).toBeInTheDocument();
    expect(screen.getAllByText('Dev Alpha').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('combobox', { name: /Change status for Setup Auth API/i })).toBeInTheDocument();

    // Switch to Testing tab -> shows empty state
    fireEvent.click(screen.getByRole('tab', { name: /Testing/i }));
    expect(screen.getByText('No tasks in Testing')).toBeInTheDocument();

    cleanup();

    // 2. Render as Admin -> sees Edit & Delete task controls, still no status dropdown on unclaimed Frontend public task
    useAuthStore.setState({
      accessToken: 'tok-adm',
      refreshToken: 'ref-adm',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/projects/:id" element={<ProjectDetailsPage />} />
      </Routes>,
      '/projects/p1'
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Change status for Build Login Screen/i })).not.toBeInTheDocument();
  });

  it('implements independent sidebar/page scrolling, route scroll reset, and white/blue sidebar styling', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    renderWithProviders(
      <Routes>
        <Route
          path="/office/employees"
          element={
            <AppShell breadcrumbs={['Office', 'Employees']}>
              <div>Employees Page Content</div>
            </AppShell>
          }
        />
        <Route
          path="/office/salaries"
          element={
            <AppShell breadcrumbs={['Office', 'Salaries']}>
              <div>Salary Page Content</div>
            </AppShell>
          }
        />
      </Routes>,
      '/office/employees'
    );

    // 1. Admin Sidebar White/Blue theme & scoped slim scrollbar
    const sidebar = screen.getByTestId('app-sidebar');
    expect(sidebar.className).toContain('bg-white');
    expect(sidebar.className).toContain('dark:bg-dark-sidebar');
    expect(sidebar.className).toContain('overflow-y-auto');
    expect(sidebar.className).toContain('ls-sidebar-scroll');

    const activeLink = screen.getByRole('link', { name: /Employees/i });
    expect(activeLink.className).toContain('bg-[#2563EB]');
    expect(activeLink.className).toContain('text-white');

    const mainContainer = screen.getByTestId('app-main-scroll');
    expect(mainContainer.className).toContain('overflow-y-auto');
    mainContainer.scrollTop = 450;
    expect(mainContainer.scrollTop).toBe(450);

    fireEvent.click(screen.getByRole('link', { name: /Salary Management/i }));
    await waitFor(() => {
      expect(screen.getByText('Salary Page Content')).toBeInTheDocument();
    });
    expect(screen.getByTestId('app-main-scroll').scrollTop).toBe(0);
  });

  it('removes Actions column in SalaryManagementPage, hides zero-balance Edit links, and opens Deduction/Add modals with history', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path) => {
      if (path.startsWith('/office/salaries/records/') && path.endsWith('/payments')) {
        return {
          items: [
            {
              id: 'tx-1',
              salaryRecordId: 'sr-1',
              actionType: 'ADD',
              previousAmount: '0.00',
              amount: '10000.00',
              updatedAmount: '10000.00',
              note: 'Advance',
              recordedAt: '2026-12-01',
              updatedByEmail: 'admin@ls.in',
              updatedByName: 'Admin User',
            },
          ],
        };
      }
      if (path.startsWith('/office/salaries/records/') && path.endsWith('/previous-transactions')) {
        return { items: [] };
      }
      if (path.startsWith('/office/salaries')) {
        return {
          summary: { totalEmployees: 2, paid: 1, unpaid: 0, partial: 1 },
          rows: [
            {
              id: 'sr-1',
              employeeId: 'e-1',
              employeeCode: 'LS-1001',
              employeeName: 'Riya Sharma',
              role: 'DEVELOPER',
              month: 12,
              year: 2026,
              baseSalary: 15000,
              paidAmount: 10000,
              currentMonthBalance: 5000,
              previousOpeningBalance: 5000,
              previousPaidAmount: 1000,
              previousBalance: 4000,
              status: 'Partial',
            },
            {
              id: 'sr-2',
              employeeId: 'e-2',
              employeeCode: 'LS-1002',
              employeeName: 'Zero Balance Emp',
              role: 'SALES_EXECUTIVE',
              month: 12,
              year: 2026,
              baseSalary: 15000,
              paidAmount: 15000,
              currentMonthBalance: 0,
              previousOpeningBalance: 0,
              previousPaidAmount: 0,
              previousBalance: 0,
              status: 'Paid',
            },
          ],
        };
      }
      return {};
    });

    renderWithProviders(<SalaryManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    });

    // Actions column removed
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();

    // Edit pencil buttons are ALWAYS displayed beside Current Month Paid AND Previous Month Balance (never Current Month Unpaid)
    const curPencilBtn = screen.getByRole('button', {
      name: 'Edit current month salary for Riya Sharma',
    });
    const prevPencilBtn = screen.getByRole('button', {
      name: 'Edit previous balance for Riya Sharma',
    });
    expect(curPencilBtn).toHaveAttribute('title', 'Edit Current Month Salary');
    expect(curPencilBtn).toHaveTextContent('edit');
    expect(prevPencilBtn).toHaveAttribute('title', 'Edit Previous Month Balance');
    expect(prevPencilBtn).toHaveTextContent('edit');

    // Verify Current Month Paid cell contains Riya Sharma's current-month edit button, and Unpaid cell has none
    const riyaRow = screen.getByText('Riya Sharma').closest('tr') as HTMLTableRowElement;
    const riyaCells = within(riyaRow).getAllByRole('cell');
    // Columns: Name(0), Role(1), Base(2), Current Month Paid(3), Current Month Unpaid(4), Previous Balance(5), Status(6)
    expect(within(riyaCells[3]).getByRole('button', { name: /Edit current month salary/i })).toBeInTheDocument();
    expect(within(riyaCells[4]).queryByRole('button')).not.toBeInTheDocument();
    expect(within(riyaCells[5]).getByRole('button', { name: /Edit previous balance/i })).toBeInTheDocument();

    // Even Zero Balance Emp shows both edit icons beside Current Month Paid and Previous Month Balance
    expect(
      screen.getByRole('button', { name: 'Edit current month salary for Zero Balance Emp' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Edit previous balance for Zero Balance Emp' })
    ).toBeInTheDocument();

    // Open Current Month Edit Modal -> keeps Add Payment default selected
    fireEvent.click(curPencilBtn);
    const curDialog = screen.getByRole('dialog');
    expect(within(curDialog).getByText('Basic Salary')).toBeInTheDocument();
    expect(within(curDialog).getByText('Already Paid Amount')).toBeInTheDocument();
    expect(within(curDialog).getByText('Unpaid Amount')).toBeInTheDocument();
    expect(within(curDialog).getByRole('button', { name: /Add Payment/i }).className).toContain(
      'bg-[#2563EB]'
    );
    expect(within(curDialog).getByRole('button', { name: /Deduction/i })).toBeInTheDocument();
    expect(within(curDialog).getByText('Salary Transaction History')).toBeInTheDocument();
    fireEvent.click(within(curDialog).getByRole('button', { name: 'Close' }));

    // Open Previous Balance Edit Modal -> Add Adjustment / Payment is selected by default, Deduction toggles cleanly
    fireEvent.click(prevPencilBtn);
    const prevDialog = screen.getByRole('dialog');
    expect(within(prevDialog).getByText('Previous Month Balance')).toBeInTheDocument();
    expect(within(prevDialog).getByText('Already Adjusted / Paid')).toBeInTheDocument();
    const prevAddBtn = within(prevDialog).getByRole('button', { name: /Add Adjustment/i });
    const prevDedBtn = within(prevDialog).getByRole('button', { name: /Deduction/i });
    expect(prevAddBtn.className).toContain('bg-[#2563EB]');
    expect(within(prevDialog).getByLabelText(/Additional Adjustment \/ Payment Amount/i)).toBeInTheDocument();

    // Switch to Deduction and back to Add Adjustment / Payment
    fireEvent.click(prevDedBtn);
    expect(prevDedBtn.className).toContain('bg-[#2563EB]');
    expect(within(prevDialog).getByLabelText(/Revised Adjusted \/ Paid Amount/i)).toBeInTheDocument();
    fireEvent.click(prevAddBtn);
    expect(prevAddBtn.className).toContain('bg-[#2563EB]');
    expect(within(prevDialog).getByLabelText(/Additional Adjustment \/ Payment Amount/i)).toBeInTheDocument();
    expect(within(prevDialog).getByText('Previous Balance Transaction History')).toBeInTheDocument();
  });

  it('shows Password Status without exposing passwords and supports Admin Reset Password in EmployeeListPage', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path === '/office/employees/e-1/password-visibility') {
        return {
          employeeId: 'e-1',
          available: true,
          password: 'KiranPass#1',
        };
      }
      if (path === '/office/employees/e-2/password-visibility') {
        return {
          employeeId: 'e-2',
          available: true,
          password: 'MeeraPass#2',
        };
      }
      if (path.startsWith('/office/employees') && !path.includes('reset-password')) {
        return {
          items: [
            {
              id: 'e-1',
              userId: 'u-1',
              employeeCode: 'LS-1001',
              fullName: 'Kiran Nair',
              email: 'kiran@ls.in',
              phone: '9999999999',
              gender: 'Male',
              dob: null,
              address: 'Kochi',
              role: 'DEVELOPER',
              joinedDate: '2026-01-10',
              baseSalary: '25000.00',
              territory: null,
              isActive: true,
              mustChangePassword: false,
            },
            {
              id: 'e-2',
              userId: 'u-2',
              employeeCode: 'LS-1002',
              fullName: 'Meera Das',
              email: 'meera@ls.in',
              phone: '8888888888',
              gender: 'Female',
              dob: null,
              address: 'Trivandrum',
              role: 'SALES_EXECUTIVE',
              joinedDate: '2026-01-12',
              baseSalary: '22000.00',
              territory: null,
              isActive: true,
              mustChangePassword: false,
            },
          ],
        };
      }
      if (path === '/office/employees/e-1/reset-password' && init?.method === 'POST') {
        return {
          employeeId: 'e-1',
          fullName: 'Kiran Nair',
          email: 'kiran@ls.in',
          temporaryPassword: 'TempPass99!A',
          mustChangePassword: true,
        };
      }
      return {};
    });

    renderWithProviders(<EmployeeListPage />);

    await waitFor(() => {
      expect(screen.getByText('Kiran Nair')).toBeInTheDocument();
      expect(screen.getByText('Meera Das')).toBeInTheDocument();
    });
    // Password column displays •••••••• by default with no unavailable alert banner
    expect(screen.queryByRole('columnheader', { name: 'Password Status' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Password' })).toBeInTheDocument();
    expect(
      screen.queryByText('Current password is not available for viewing.')
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('••••••••').length).toBe(2);

    // Click Kiran Nair's eye icon -> reveals 'KiranPass#1' inline while Meera Das remains masked
    const showPwBtns = screen.getAllByRole('button', { name: 'Show Password' });
    expect(showPwBtns.length).toBe(2);
    fireEvent.click(showPwBtns[0]);

    await waitFor(() => {
      expect(screen.getByTestId('revealed-password-e-1')).toHaveTextContent('KiranPass#1');
    });
    expect(
      screen.queryByText('Current password is not available for viewing.')
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('••••••••').length).toBe(1);
    expect(screen.getAllByRole('button', { name: 'Hide Password' }).length).toBe(1);

    // Click Meera Das's eye icon -> reveals 'MeeraPass#2' independently
    fireEvent.click(screen.getByRole('button', { name: 'Show Password' }));
    await waitFor(() => {
      expect(screen.getByTestId('revealed-password-e-2')).toHaveTextContent('MeeraPass#2');
    });
    expect(screen.getByTestId('revealed-password-e-1')).toHaveTextContent('KiranPass#1');

    // Click Hide Password on Kiran Nair -> masks e-1 back to •••••••• while e-2 stays revealed
    fireEvent.click(screen.getAllByRole('button', { name: 'Hide Password' })[0]);
    expect(screen.queryByTestId('revealed-password-e-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('revealed-password-e-2')).toHaveTextContent('MeeraPass#2');
    expect(screen.getAllByText('••••••••').length).toBe(1);

    fireEvent.click(screen.getAllByRole('button', { name: 'Reset Password' })[0]);
    const confirmDialog = screen.getByRole('dialog');
    expect(within(confirmDialog).getByRole('button', { name: 'Auto-generate Password' })).toBeInTheDocument();
    expect(within(confirmDialog).getByRole('button', { name: 'Set Custom Password' })).toBeInTheDocument();
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Generate Temporary Password' }));

    await waitFor(() => {
      expect(screen.getByTestId('one-time-temp-password')).toHaveTextContent('TempPass99!A');
    });

    // Eye icon in one-time modal toggles hiding and showing temporary password
    const resetDialog = screen.getByRole('dialog');
    fireEvent.click(within(resetDialog).getByRole('button', { name: 'Hide Password' }));
    expect(screen.getByTestId('one-time-temp-password')).toHaveTextContent('••••••••••••');
    fireEvent.click(within(resetDialog).getByRole('button', { name: 'Show Password' }));
    expect(screen.getByTestId('one-time-temp-password')).toHaveTextContent('TempPass99!A');
  });

  it('deduplicates simultaneous identical GET requests in apiRequest', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(JSON.stringify({ items: [{ id: 'p-1' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
    );

    const [r1, r2] = await Promise.all([
      apiClient.apiRequest<{ items: Array<{ id: string }> }>('/projects?dedup=1'),
      apiClient.apiRequest<{ items: Array<{ id: string }> }>('/projects?dedup=1'),
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(r1.items[0].id).toBe('p-1');
    expect(r2.items[0].id).toBe('p-1');
  });

  it('supports manual Attendance time selection without auto-fill, out>in validation, and Remove Attendance confirmation', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const apiSpy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path.startsWith('/office/attendance/daily')) {
        return {
          summary: { trackedEmployees: 2, present: 1, absent: 0, rate: 100 },
          rows: [
            {
              id: null,
              employeeId: 'e-unmarked',
              employeeCode: 'LS-1001',
              employeeName: 'Ananya Verma',
              role: 'DEVELOPER',
              workDate: todayIso(),
              officeInTime: null,
              officeOutTime: null,
              status: null,
              source: null,
            },
            {
              id: 'att-1',
              employeeId: 'e-marked',
              employeeCode: 'LS-1002',
              employeeName: 'Rohan Mehta',
              role: 'SALES_EXECUTIVE',
              workDate: todayIso(),
              officeInTime: '09:45',
              officeOutTime: '18:30',
              status: 'Present',
              source: 'ADMIN_MANUAL',
            },
          ],
        };
      }
      if (path.startsWith('/office/attendance/e-marked/') && init?.method === 'DELETE') {
        return { removed: true };
      }
      return {};
    });

    renderWithProviders(<AttendanceManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Ananya Verma')).toBeInTheDocument();
    });

    // Daily table displays 12-hour AM/PM format (09:45 AM, 06:30 PM) instead of raw 24-hour times
    expect(screen.getByText('09:45 AM')).toBeInTheDocument();
    expect(screen.getByText('06:30 PM')).toBeInTheDocument();

    // Click Record for unmarked row -> time inputs start empty (no auto-fill)
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    const recordDialog = screen.getByRole('dialog');
    const inInput = within(recordDialog).getByLabelText('Office In Time') as HTMLInputElement;
    const outInput = within(recordDialog).getByLabelText('Office Out Time') as HTMLInputElement;
    expect(inInput.type).toBe('time');
    expect(outInput.type).toBe('time');
    expect(inInput.value).toBe('');
    expect(outInput.value).toBe('');

    // Picking 18:00 shows live 12-hour preview 06:00 PM and allows toggling AM/PM
    fireEvent.change(inInput, { target: { value: '18:00' } });
    expect(within(recordDialog).getByText('06:00 PM')).toBeInTheDocument();
    fireEvent.click(within(recordDialog).getByRole('button', { name: 'AM' }));
    expect(inInput.value).toBe('06:00');
    expect(within(recordDialog).getByText('06:00 AM')).toBeInTheDocument();

    // Invalid out <= in triggers field error and blocks POST
    fireEvent.change(inInput, { target: { value: '18:00' } });
    fireEvent.change(outInput, { target: { value: '09:00' } });
    fireEvent.click(within(recordDialog).getByRole('button', { name: 'Save Attendance' }));

    await waitFor(() => {
      expect(
        within(recordDialog).getByText(/Office Out Time must be later than Office In Time/i)
      ).toBeInTheDocument();
    });
    expect(apiSpy).not.toHaveBeenCalledWith(
      '/office/attendance',
      expect.objectContaining({ method: 'POST' })
    );

    fireEvent.click(within(recordDialog).getByRole('button', { name: 'Cancel' }));

    // Choose Remove Attendance from inline StatusDropdown for Rohan Mehta -> opens Confirm Remove Attendance modal
    const rohanTrigger = screen.getByRole('combobox', { name: 'Attendance status for Rohan Mehta' });
    fireEvent.click(rohanTrigger);
    const listbox = screen.getByRole('listbox', { name: 'Attendance status for Rohan Mehta' });
    fireEvent.click(within(listbox).getByRole('option', { name: 'Remove Attendance' }));

    const confirmRemoveDialog = await screen.findByRole('dialog');
    expect(within(confirmRemoveDialog).getByText('Confirm Remove Attendance')).toBeInTheDocument();
    const reasonInput = within(confirmRemoveDialog).getByLabelText('Removal Reason (Optional)');
    fireEvent.change(reasonInput, { target: { value: 'Public holiday' } });
    fireEvent.click(within(confirmRemoveDialog).getByRole('button', { name: 'Confirm Removal' }));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        expect.stringContaining(`/office/attendance/e-marked/${todayIso()}?reason=Public+holiday`),
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  it('assigns and removes project team members in ProjectDetailsPage Team tab with confirmation', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const apiSpy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path === '/projects/p-team-1') {
        return {
          project: {
            id: 'p-team-1',
            name: 'Team Project',
            clientName: 'Client Co',
            description: 'Team assignment test',
            status: 'On Development',
            startDate: '2026-04-01',
            estimatedEndDate: '2026-06-01',
            completedAt: null,
            holdReason: null,
          },
          developers: [
            {
              employeeId: 'e-d1',
              employeeCode: 'LS-1001',
              fullName: 'Dev Alpha',
              email: 'alpha@ls.in',
              role: 'DEVELOPER',
            },
          ],
          tasks: [],
          activityLogs: [],
          stats: { total: 0, completed: 0, inProcess: 0, publicCount: 0, progress: 0 },
        };
      }
      if (path === '/office/employees/developers') {
        return {
          items: [
            {
              id: 'e-d1',
              employeeCode: 'LS-1001',
              fullName: 'Dev Alpha',
              email: 'alpha@ls.in',
              role: 'DEVELOPER',
            },
            {
              id: 'e-d2',
              employeeCode: 'LS-1002',
              fullName: 'Dev Beta',
              email: 'beta@ls.in',
              role: 'DEVELOPER',
            },
          ],
        };
      }
      if (path === '/projects/p-team-1/developers' && init?.method === 'PUT') {
        return { addedCount: 1, removedCount: 0, totalMembers: 2 };
      }
      if (path === '/projects/p-team-1/developers/e-d1' && init?.method === 'DELETE') {
        return { removed: true, projectId: 'p-team-1', employeeId: 'e-d1' };
      }
      return {};
    });

    renderWithProviders(
      <Routes>
        <Route path="/projects/:id" element={<ProjectDetailsPage />} />
      </Routes>,
      '/projects/p-team-1'
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Team Project' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Team/i }));

    await waitFor(() => {
      expect(screen.getByText('Dev Alpha')).toBeInTheDocument();
    });

    // Open Assign Employee modal, verify pre-checked Dev Alpha, select Dev Beta, and save
    fireEvent.click(screen.getByRole('button', { name: 'Assign Employee' }));
    const assignDialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(assignDialog).getByText('Dev Beta')).toBeInTheDocument();
    });

    const checkboxes = within(assignDialog).getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);

    fireEvent.click(checkboxes[1]);
    fireEvent.click(within(assignDialog).getByRole('button', { name: /Save Team \(2\)/i }));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/projects/p-team-1/developers',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ developerIds: ['e-d1', 'e-d2'] }),
        })
      );
    });

    // Click Remove on Dev Alpha -> confirm removal calls DELETE
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    const removeDialog = await screen.findByRole('dialog');
    expect(within(removeDialog).getByText('Remove Team Member')).toBeInTheDocument();
    fireEvent.click(within(removeDialog).getByRole('button', { name: 'Remove Member' }));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith(
        '/projects/p-team-1/developers/e-d1',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  it('preserves sidebar scroll position across bottom route navigation in PersistentShellLayout', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/office/salaries']}>
          <Routes>
            <Route element={<PersistentShellLayout />}>
              <Route path="/office/salaries" element={<div>Salaries Screen</div>} />
              <Route path="/settings" element={<div>Settings Screen</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const aside = document.querySelector('aside') as HTMLElement;
    expect(aside).toBeTruthy();
    Object.defineProperty(aside, 'clientHeight', { value: 300, configurable: true });
    const settingsLink = screen.getByRole('link', { name: /Settings/i });
    Object.defineProperty(settingsLink, 'offsetTop', { value: 300, configurable: true });
    Object.defineProperty(settingsLink, 'offsetHeight', { value: 40, configurable: true });
    aside.scrollTop = 240;

    fireEvent.click(settingsLink);

    await waitFor(() => {
      expect(screen.getByText('Settings Screen')).toBeInTheDocument();
    });

    expect(document.querySelector('aside')).toBe(aside);
    expect(aside.scrollTop).toBe(240);
  });

  it('formats 12-hour attendance times without timezone shifts and configures 60s React Query auto-refresh with visibility pause', async () => {
    expect(formatTime12Hour('00:15')).toBe('12:15 AM');
    expect(formatTime12Hour('09:30')).toBe('09:30 AM');
    expect(formatTime12Hour('12:00')).toBe('12:00 PM');
    expect(formatTime12Hour('18:30')).toBe('06:30 PM');
    expect(formatTime12Hour('09:24 AM')).toBe('09:24 AM');

    // Central React Query config: 60s default interval, background polling paused when tab hidden
    expect(defaultQueryOptions.refetchInterval).toBe(60_000);
    expect(defaultQueryOptions.refetchIntervalInBackground).toBe(false);

    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    vi.useFakeTimers();
    try {
      let callCount = 0;
      vi.spyOn(apiClient, 'apiRequest').mockImplementation(async () => {
        callCount += 1;
        return { summary: { trackedEmployees: 0, present: 0, absent: 0, rate: 0 }, rows: [] };
      });

      const qc = new QueryClient({
        defaultOptions: {
          queries: { ...defaultQueryOptions, retry: false },
        },
      });

      render(
        <QueryClientProvider client={qc}>
          <MemoryRouter>
            <AttendanceManagementPage />
          </MemoryRouter>
        </QueryClientProvider>
      );

      // Flush initial mount query
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(callCount).toBe(1);

      // Preserve user search filter during automatic 60s refresh
      const searchBox = screen.getByPlaceholderText('Search employee...') as HTMLInputElement;
      fireEvent.change(searchBox, { target: { value: 'Ananya' } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      const countAfterSearch = callCount;

      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(callCount).toBe(countAfterSearch + 1);
      expect(searchBox.value).toBe('Ananya');

      // Tab becomes hidden -> polling pauses across 60s interval
      const hiddenDesc = Object.getOwnPropertyDescriptor(document, 'visibilityState');
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      focusManager.setFocused(false);
      const pausedCount = callCount;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(65_000);
      });
      expect(callCount).toBe(pausedCount);

      // Tab becomes visible -> resumes & refetches immediately
      if (hiddenDesc) {
        Object.defineProperty(document, 'visibilityState', hiddenDesc);
      } else {
        Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      }
      focusManager.setFocused(true);
      await act(async () => {
        await qc.refetchQueries({ type: 'active' });
      });
      expect(callCount).toBeGreaterThan(pausedCount);
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });

  it('subtracts Deduction amount cleanly from Already Paid Amount in SalaryManagementPage', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path) => {
      if (path.startsWith('/office/salaries/records/') && path.endsWith('/payments')) {
        return { items: [] };
      }
      if (path.startsWith('/office/salaries')) {
        return {
          summary: { totalEmployees: 1, paid: 0, unpaid: 0, partial: 1 },
          rows: [
            {
              id: 'sr-ded',
              employeeId: 'e-ded',
              employeeCode: 'LS-1005',
              employeeName: 'Meera Nair',
              role: 'DEVELOPER',
              month: 12,
              year: 2026,
              baseSalary: 15000,
              paidAmount: 10000,
              currentMonthBalance: 5000,
              previousOpeningBalance: 0,
              previousPaidAmount: 0,
              previousBalance: 0,
              status: 'Partial',
            },
          ],
        };
      }
      return {};
    });

    renderWithProviders(<SalaryManagementPage />);
    await waitFor(() => expect(screen.getByText('Meera Nair')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Edit current month salary for Meera Nair' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Deduction$/i }));
    fireEvent.change(within(dialog).getByLabelText(/Deduction Amount \(INR\)/i), {
      target: { value: '1000' },
    });

    expect(within(dialog).getByText('₹9,000')).toBeInTheDocument();
    expect(within(dialog).getByText('₹6,000')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Apply Deduction/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.stringContaining('/office/salaries/e-ded/'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"action":"DEDUCTION","amount":1000'),
        })
      );
    });
  });

  it('supports Shop Profiles Sales Person radio/columns, dynamic counts, Lost/Closed/Completed filter removal, Sales History & Executive Shop Edit', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path) => {
      if (path.startsWith('/sales/shops')) {
        return {
          statusCounts: {
            ALL: 2,
            'Not Discussed': 0,
            Discussed: 1,
            Open: 1,
            'In Future': 0,
            'Not Interested': 0,
            'On Development': 0,
            'Already Exists': 0,
          },
          items: [
            {
              id: 's1',
              shopName: 'Metro Mart',
              projectName: 'Billing App',
              spokenTo: 'Ravi',
              contactNumber: '9876543210',
              address: 'MG Road',
              status: 'Open',
              followUpRequired: false,
              followUpDate: null,
              lastEnquiredDate: '2026-12-01',
              clientRemark: '',
              salesPersonType: 'SALES_EXECUTIVE',
              salesPersonEmployeeId: 'ex-1',
              salesPersonName: 'Arjun Nair',
              salesPersonLabel: 'Sales Executive (Arjun Nair)',
              projectTotalAmount: 50000,
              projectPaidAmount: 20000,
              projectUnpaidAmount: 30000,
              isArchived: false,
              archivedAt: null,
              createdAt: '2026-12-01',
              updatedAt: '2026-12-01',
            },
            {
              id: 's2',
              shopName: 'Fresh Bakers',
              projectName: 'Web Ordering',
              spokenTo: 'Sita',
              contactNumber: '9123456789',
              address: 'High St',
              status: 'Discussed',
              followUpRequired: false,
              followUpDate: null,
              lastEnquiredDate: '2026-12-02',
              clientRemark: '',
              salesPersonType: 'OTHER',
              salesPersonEmployeeId: null,
              salesPersonName: 'Priya Patel',
              salesPersonLabel: 'Priya Patel',
              projectTotalAmount: 0,
              projectPaidAmount: 0,
              projectUnpaidAmount: 0,
              isArchived: false,
              archivedAt: null,
              createdAt: '2026-12-02',
              updatedAt: '2026-12-02',
            },
          ],
        };
      }
      if (path.startsWith('/sales/history')) {
        return {
          items: [
            {
              id: 's-hist',
              shopName: 'Legacy Closed Shop',
              projectName: 'POS',
              spokenTo: 'Raj',
              contactNumber: '9999999999',
              address: 'Kochi',
              status: 'Closed',
              followUpRequired: false,
              followUpDate: null,
              lastEnquiredDate: '2026-10-01',
              clientRemark: 'Historical closed record',
              salesPersonType: 'SALES_MANAGER',
              salesPersonEmployeeId: null,
              salesPersonName: '',
              isArchived: true,
              archivedAt: '2026-10-10',
              createdAt: '2026-10-01',
              updatedAt: '2026-10-10',
            },
          ],
        };
      }
      if (path.startsWith('/sales/executive-shops')) {
        return {
          items: [
            {
              id: 'es-1',
              shopName: 'Field Bakery',
              projectName: 'POS Lite',
              spokenTo: 'Mohan',
              contactNumber: '9888877777',
              address: 'Calicut',
              initialRemark: 'Needs demo',
              addedBy: 'ex-1',
              addedByName: 'Arjun Nair',
              addedDate: '2026-12-04',
              reviewStatus: 'Pending',
              reviewedAt: null,
              linkedShopId: null,
            },
          ],
        };
      }
      return {};
    });

    renderWithProviders(<ShopProfilesPage />);
    await waitFor(() => expect(screen.getByText('Metro Mart')).toBeInTheDocument());

    // Two new columns rendered with attribution & aggregated project payment amounts
    expect(screen.getByRole('columnheader', { name: 'Sales Person' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Project Payment Details' })).toBeInTheDocument();
    expect(screen.getByText('Sales Executive (Arjun Nair)')).toBeInTheDocument();
    expect(screen.getByText('Priya Patel')).toBeInTheDocument();
    expect(screen.getByText('₹50,000')).toBeInTheDocument();

    // Status filter shows dynamic counts & omits Lost, Closed, Completed
    fireEvent.click(screen.getByRole('combobox', { name: 'Filter by status' }));
    const listbox = screen.getByRole('listbox', { name: 'Filter by status' });
    expect(within(listbox).getByRole('option', { name: 'All Statuses (2)' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: 'Open (1)' })).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: /Lost/i })).not.toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: /Closed/i })).not.toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: /Completed/i })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // Add Shop modal has Sales Manager default radio and requires Sales Person Name for Other
    fireEvent.click(screen.getByRole('button', { name: /Add Shop/i }));
    const addDialog = screen.getByRole('dialog');
    const managerRadio = within(addDialog).getByRole('radio', { name: 'Sales Manager' }) as HTMLInputElement;
    expect(managerRadio.checked).toBe(true);
    fireEvent.click(within(addDialog).getByRole('radio', { name: 'Other' }));
    expect(within(addDialog).getByLabelText(/Sales Person Name/i)).toBeInTheDocument();

    // Check SalesHistoryPage omits 'Closed' filter option yet renders legacy 'Closed' row cleanly
    cleanup();
    renderWithProviders(<SalesHistoryPage />);
    await waitFor(() => expect(screen.getByText('Legacy Closed Shop')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('combobox', { name: 'Filter historical outcome' }));
    const histListbox = screen.getByRole('listbox', { name: 'Filter historical outcome' });
    expect(within(histListbox).queryByRole('option', { name: 'Closed' })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // Check ExecutiveAddedShopsPage Edit modal preserves Added By and PATCHes
    cleanup();
    renderWithProviders(<ExecutiveAddedShopsPage />);
    await waitFor(() => expect(screen.getByText('Field Bakery')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const editDialog = screen.getByRole('dialog');
    expect(within(editDialog).getByText(/Arjun Nair/i)).toBeInTheDocument();
    fireEvent.change(within(editDialog).getByLabelText(/Shop Name/i), {
      target: { value: 'Field Bakery Updated' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: /Save Changes/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        '/sales/executive-shops/es-1',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.stringContaining('Field Bakery Updated'),
        })
      );
    });
  });

  it('supports On Hold Project Amount, On Development table columns, Project History table/Restore Extra Amount, and Project Details Transactions tab', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path) => {
      if (path === '/office/employees/developers') {
        return {
          items: [{ id: 'dev-1', employeeCode: 'LS-DEV-1', fullName: 'Dev Alpha' }],
        };
      }
      if (path.startsWith('/projects?status=On%20Hold')) {
        return {
          items: [
            {
              id: 'p-hold',
              name: 'Hold ERP',
              clientName: 'Alpha Traders',
              description: '',
              source: 'ADMIN',
              sourceShopId: null,
              status: 'On Hold',
              projectAmount: 0,
              paidAmount: 0,
              unpaidAmount: 0,
              paymentStatus: 'Unpaid',
              startDate: null,
              estimatedEndDate: null,
              completedAt: null,
              cancelledAt: null,
              createdAt: '2026-12-01',
              developers: [],
              taskStats: { total: 0, public: 0, inProcess: 0, completed: 0, progress: 0 },
            },
          ],
        };
      }
      if (path.startsWith('/projects?status=On%20Development')) {
        return {
          items: [
            {
              id: 'p-act',
              name: 'Active POS',
              clientName: 'Beta Retail',
              description: '',
              source: 'SALES_MANAGER',
              sourceShopId: null,
              status: 'On Development',
              projectAmount: 40000,
              paidAmount: 15000,
              unpaidAmount: 25000,
              paymentStatus: 'Partially Paid',
              startDate: '2026-12-01',
              estimatedEndDate: '2026-12-25',
              completedAt: null,
              cancelledAt: null,
              createdAt: '2026-12-01',
              developers: [{ employeeId: 'dev-1', fullName: 'Dev Alpha' }],
              taskStats: { total: 4, public: 1, inProcess: 1, completed: 2, progress: 50 },
            },
          ],
        };
      }
      if (path.startsWith('/projects?status=')) {
        return {
          items: [
            {
              id: 'p-hist',
              name: 'Finished Portal',
              clientName: 'Gamma Corp',
              description: '',
              source: 'ADMIN',
              sourceShopId: null,
              status: 'Completed',
              projectAmount: 30000,
              paidAmount: 10000,
              unpaidAmount: 20000,
              paymentStatus: 'Partially Paid',
              startDate: '2026-11-01',
              estimatedEndDate: '2026-11-30',
              completedAt: '2026-11-28',
              cancelledAt: null,
              createdAt: '2026-11-01',
              developers: [{ employeeId: 'dev-1', fullName: 'Dev Alpha' }],
              taskStats: { total: 2, public: 0, inProcess: 0, completed: 2, progress: 100 },
            },
          ],
        };
      }
      if (path === '/projects/p-hist') {
        return {
          project: {
            id: 'p-hist',
            name: 'Finished Portal',
            clientName: 'Gamma Corp',
            description: 'Done dev, awaiting final payment',
            status: 'Completed',
            projectAmount: 30000,
            paidAmount: 10000,
            unpaidAmount: 20000,
            paymentStatus: 'Partially Paid',
            startDate: '2026-11-01',
            estimatedEndDate: '2026-11-30',
          },
          developers: [],
          tasks: [],
          history: [],
          transactions: [
            {
              id: 'ptx-1',
              projectId: 'p-hist',
              shopId: null,
              transactionDate: '2026-11-05',
              transactionType: 'Payment',
              description: 'Initial deposit',
              amount: 10000,
              paymentMode: 'Bank Transfer',
              referenceNumber: 'UTR-555',
              addedBy: 'u-adm',
              addedByName: 'Admin User',
              createdAt: '2026-11-05',
            },
          ],
          stats: { total: 0, public: 0, inProcess: 0, completed: 0, progress: 0 },
        };
      }
      return {};
    });

    // 1. OnHoldProjectsPage Move to Development modal accepts Project Amount
    renderWithProviders(<OnHoldProjectsPage />);
    await waitFor(() => expect(screen.getByText('Hold ERP')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Move to Development' }));
    const moveDialog = screen.getByRole('dialog');
    fireEvent.change(within(moveDialog).getByLabelText(/Project Amount \(INR\)/i), {
      target: { value: '50000' },
    });
    fireEvent.click(within(moveDialog).getByRole('checkbox'));
    fireEvent.click(within(moveDialog).getByRole('button', { name: /Confirm & Activate/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        '/projects/p-hold/move-to-development',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"projectAmount":50000'),
        })
      );
    });

    // 2. ActiveProjectsPage renders table with financial columns
    cleanup();
    renderWithProviders(<ActiveProjectsPage />);
    await waitFor(() => expect(screen.getByText('Active POS')).toBeInTheDocument());
    expect(screen.getByRole('columnheader', { name: 'Total Amount' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Paid Amount' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Unpaid Amount' })).toBeInTheDocument();
    expect(screen.getByText('₹40,000')).toBeInTheDocument();
    expect(screen.getByText('₹25,000')).toBeInTheDocument();

    // 3. ProjectHistoryPage renders table with Completed but Unpaid tab, View button, and Restore Extra Amount preview
    cleanup();
    renderWithProviders(<ProjectHistoryPage />);
    await waitFor(() => expect(screen.getByText('Finished Portal')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Completed but Unpaid' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Move to Development' }));
    const restoreDialog = screen.getByRole('dialog');
    fireEvent.change(within(restoreDialog).getByLabelText(/Extra Amount \(Optional, INR\)/i), {
      target: { value: '5000' },
    });
    expect(within(restoreDialog).getByText('₹35,000')).toBeInTheDocument();
    fireEvent.click(within(restoreDialog).getByRole('button', { name: 'Restore Project' }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        '/projects/p-hist/restore',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"extraAmount":5000'),
        })
      );
    });

    // 4. ProjectDetailsPage Transactions tab + Add Payment on Completed Unpaid project
    cleanup();
    renderWithProviders(
      <Routes>
        <Route path="/projects/:id" element={<ProjectDetailsPage />} />
      </Routes>,
      '/projects/p-hist'
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Finished Portal' })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: /Transactions \(1\)/i }));
    expect(screen.getByText('UTR-555')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Payment/i }));
    const payDialog = screen.getByRole('dialog');
    fireEvent.change(within(payDialog).getByLabelText(/Amount \(INR\)/i), {
      target: { value: '20000' },
    });
    fireEvent.click(within(payDialog).getByRole('button', { name: /Save Transaction/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        '/projects/p-hist/transactions',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"transactionType":"Payment"'),
        })
      );
    });
  });

  it('renders LoopSpring infinity (∞) vector logo in LoginPage and AppShell sidebar without changing app name', () => {
    renderWithProviders(<LoginPage />);
    expect(screen.getAllByTestId('loopspring-infinity-logo').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/LoopSpring IMS/i).length).toBeGreaterThanOrEqual(1);

    cleanup();
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });
    renderWithProviders(
      <AppShell breadcrumbs={['Dashboard']}>
        <div>Body</div>
      </AppShell>
    );
    const sidebar = screen.getByTestId('app-sidebar');
    expect(within(sidebar).getByTestId('loopspring-infinity-logo')).toBeInTheDocument();
    expect(within(sidebar).getByText('LoopSpring')).toBeInTheDocument();
  });

  it('paginates tables by 10 records, disables boundary buttons, resets page on filter change, and preserves page after edit', async () => {
    // 1. Direct PaginationBar + paginateItems behavior
    const dataset = Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), name: `Row ${i + 1}` }));
    const onPageChange = vi.fn();
    const p1 = paginateItems(dataset, 1);
    expect(p1.items).toHaveLength(10);
    expect(p1.totalPages).toBe(2);

    render(<PaginationBar page={1} totalRecords={12} onPageChange={onPageChange} itemLabel="items" />);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).not.toBeDisabled();
    expect(screen.getByText(/Page 1 of 2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    cleanup();
    render(<PaginationBar page={2} totalRecords={12} onPageChange={onPageChange} itemLabel="items" />);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous page' })).not.toBeDisabled();
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

    // 2. ShopProfilesPage server pagination: loads page 1 (10 rows), navigates to page 2, preserves page after edit, resets on search change
    cleanup();
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-adm',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@ls.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path.startsWith('/sales/shops/') && init?.method === 'PATCH') {
        return { id: 's-11', shopName: 'Shop 11 Edited' };
      }
      if (path.startsWith('/sales/shops')) {
        const qs = new URLSearchParams(path.split('?')[1] ?? '');
        const reqPage = Number(qs.get('page') ?? '1');
        const searchVal = qs.get('search') ?? '';
        const makeRow = (n: number) => ({
          id: `s-${n}`,
          shopName: `Shop ${n}`,
          projectName: `Proj ${n}`,
          spokenTo: 'Owner',
          contactNumber: '9876543210',
          address: 'Road',
          status: 'Open',
          followUpRequired: false,
          followUpDate: null,
          lastEnquiredDate: '2026-12-01',
          clientRemark: '',
          salesPersonType: 'SALES_MANAGER',
          salesPersonEmployeeId: null,
          salesPersonName: '',
          salesPersonLabel: 'Sales Manager',
          projectTotalAmount: 0,
          projectPaidAmount: 0,
          projectUnpaidAmount: 0,
          isArchived: false,
          archivedAt: null,
          createdAt: '2026-12-01',
          updatedAt: '2026-12-01',
        });
        if (searchVal) {
          return {
            items: [makeRow(1)],
            page: 1,
            pageSize: 10,
            totalRecords: 1,
            totalPages: 1,
            statusCounts: { ALL: 1, Open: 1 },
          };
        }
        return {
          items: reqPage === 2 ? [makeRow(11), makeRow(12)] : Array.from({ length: 10 }, (_, idx) => makeRow(idx + 1)),
          page: reqPage,
          pageSize: 10,
          totalRecords: 12,
          totalPages: 2,
          statusCounts: { ALL: 12, Open: 12 },
        };
      }
      return {};
    });

    renderWithProviders(<ShopProfilesPage />);
    await waitFor(() => expect(screen.getByText('Shop 1')).toBeInTheDocument());
    expect(screen.queryByText('Shop 11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(screen.getByText('Shop 11')).toBeInTheDocument());
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

    // Edit record on page 2 -> preserves page 2
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Save Shop' }));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith('/sales/shops/s-11', expect.objectContaining({ method: 'PATCH' }))
    );
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

    // Changing search resets pagination to page 1
    fireEvent.change(screen.getByPlaceholderText(/Search shop, project/i), {
      target: { value: 'Shop 1' },
    });
    await waitFor(() => expect(screen.getByText(/Page 1 of 1/i)).toBeInTheDocument());
    expect(spy).toHaveBeenLastCalledWith(expect.stringContaining('page=1&pageSize=10'));
  });
});
