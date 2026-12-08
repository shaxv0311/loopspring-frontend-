import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within, act } from '@testing-library/react';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { defaultQueryOptions } from '../lib/query-client';
import { formatTime12Hour } from '../lib/formatters';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ResponsiveSelect } from '../components/ui/ResponsiveSelect';
import { PaginationBar, paginateItems } from '../components/ui/PaginationBar';
import { SerialNumberTable } from '../components/ui/SerialNumberTable';
import { StatusDropdown } from '../components/ui/StatusDropdown';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { QuotationsPage } from '../features/sales/pages/QuotationsPage';
import { DailyAssignmentsPage } from '../features/sales/pages/DailyAssignmentsPage';
import { LogVisitModal } from '../features/sales/components/LogVisitModal';
import { SubmitNewShopModal } from '../features/sales/components/SubmitNewShopModal';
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
import { SettingsPage } from '../features/settings/pages/SettingsPage';
import { AdminDashboardPage } from '../features/dashboard/pages/AdminDashboardPage';
import { AppShell, PersistentShellLayout } from '../components/layout/AppShell';
import * as apiClient from '../lib/api-client';
import * as filePlatform from '../lib/platform/files';
import { useAuthStore } from '../stores/auth.store';
import { todayIso } from '../lib/formatters';

function renderWithProviders(ui: React.ReactNode, initialRoute = '/', seedQueryCache?: (qc: QueryClient) => void) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  seedQueryCache?.(qc);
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

  it('keeps Cancelled out of the shop visit status selector', () => {
    render(
      <LogVisitModal
        assignment={{ id: 'assignment-1', shopName: 'Test Shop', shopStatus: 'Open' } as never}
        loading={false}
        onClose={() => undefined}
        onSubmit={() => undefined}
      />
    );
    const statusSelect = screen.getByRole('combobox', { name: 'Updated Shop Status' });
    expect(within(statusSelect).queryByRole('option', { name: 'Cancelled' })).not.toBeInTheDocument();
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
      shopId: 'shop-manager',
      shopName: 'Metro Shop',
      clientName: 'Metro Traders',
      clientContact: '9876543210',
      clientEmail: 'buyer@example.com',
      clientAddress: '25 Market Road',
      salespersonName: 'Sales Consultant',
      salespersonPhone: '+91 9000000000',
      projectName: 'Retail Portal',
      projectAmount: '45000.00',
      projectTimeline: '30 Days',
      projectDescription: 'Billing Suite Setup',
      quotedAmount: '45000.00',
      items: [{ description: 'POS Software', quantity: 1, unitPrice: 45000, total: 45000 }],
      workingDays: 12,
      validityDays: 15,
      issuedDate: '2026-12-01',
      validUntil: '2026-12-16',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    };
    const salespersonShops = [
      { id: 'shop-manager', shopName: 'Manager Client', projectName: 'Manager Project', spokenTo: 'Owner', contactNumber: '9000000101', address: 'Manager Road', status: 'Open', salesPersonType: 'SALES_MANAGER' },
      { id: 'shop-executive', shopName: 'Executive Client', projectName: 'Executive Project', spokenTo: 'Owner', contactNumber: '9000000102', address: 'Executive Road', status: 'Open', salesPersonType: 'SALES_EXECUTIVE' },
      { id: 'shop-other', shopName: 'Other Client', projectName: 'Other Project', spokenTo: 'Owner', contactNumber: '9000000103', address: 'Other Road', status: 'Open', salesPersonType: 'OTHER', salesPersonName: 'Custom Representative' },
    ];

    const apiSpy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path === '/metadata/years') {
        const currentYear = new Date().getFullYear();
        return {
          currentYear,
          attendance: [currentYear], salaries: [currentYear], salesHistory: [currentYear],
          projectHistory: [currentYear], quotations: [2099, currentYear], executiveShops: [currentYear],
          reports: { attendance: [currentYear], salaries: [currentYear], sales: [currentYear], projects: [currentYear] },
        };
      }
      if (path === '/sales/quotations') {
        return {
          items: [
            sampleQuote,
            {
              ...sampleQuote,
              id: 'q2',
              quotationNumber: 'QT-2026-002',
              shopName: 'Apollo Shop',
              clientName: 'Apollo Retail',
              issuedDate: '2099-01-01',
              salespersonName: 'Apollo Consultant',
              salespersonPhone: '+91 9888877777',
              projectName: 'Apollo Analytics',
              projectAmount: '60000.00',
              projectTimeline: '60 Days',
              descriptionPoints: [{ description: 'Apollo saved description', amount: 60000 }],
              quotedAmount: '60000.00',
            },
          ],
        };
      }
      if (path === '/sales/quotations/q1' && init?.method === 'PATCH') {
        return { ...sampleQuote, clientName: 'Metro Traders Updated' };
      }
      if (path === '/sales/shops') return { items: salespersonShops };
      if (path.startsWith('/sales/shops/') && path.endsWith('/salesperson')) {
        const details: Record<string, { salespersonName: string; salespersonPhone: string }> = {
          'shop-manager': { salespersonName: 'Assigned Manager', salespersonPhone: '+91 9123456780' },
          'shop-executive': { salespersonName: 'Assigned Executive', salespersonPhone: '+91 9234567890' },
          'shop-other': { salespersonName: 'Custom Representative', salespersonPhone: '+91 9876543210' },
        };
        return details[path.split('/')[3]];
      }
      if (path === '/sales/quotations/company-details') {
        return {
          companyName: 'Example Company',
          companyEmail: 'contact@example.com',
          companyAddress: '1 Main Street',
          companyPhone: '+91 9876543210',
          bankName: 'Example Bank',
          accountHolderName: 'Example Company',
          accountNumber: '123456789',
          ifscCode: 'EXAM0001234',
          upiQrDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
          upiId: 'latest@upi',
        };
      }
      if (path === '/sales/quotations/q1/company-details') {
        return {
          companyName: 'Example Company', companyEmail: 'contact@example.com', companyAddress: '1 Main Street', companyPhone: '+91 9876543210',
          bankName: 'Example Bank', accountHolderName: 'Example Company', accountNumber: '123456789',
          ifscCode: 'EXAM0001234', upiQrDataUrl: 'data:image/png;base64,iVBORw0KGgo=', upiId: 'saved@upi', versionId: 'snapshot-q1',
        };
      }
      if (path === '/sales/quotations/q2/company-details') {
        return {
          companyName: 'Example Company', companyEmail: 'contact@example.com', companyAddress: '1 Main Street', companyPhone: '+91 9876543210',
          bankName: 'Example Bank', accountHolderName: 'Example Company', accountNumber: '123456789',
          ifscCode: 'EXAM0001234', upiQrDataUrl: 'data:image/png;base64,iVBORw0KGgo=', upiId: 'apollo@okaxis', versionId: 'snapshot-q2',
        };
      }
      return {};
    });
    const dlSpy = vi
      .spyOn(apiClient, 'apiDownloadBinary')
      .mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    const saveSpy = vi.spyOn(filePlatform, 'saveBinaryFile').mockResolvedValue(true);

    renderWithProviders(<QuotationsPage />, '/', (qc) => {
      qc.setQueryData(['sales', 'shops', 'for-quote'], { items: salespersonShops });
    });

    expect(screen.getByLabelText('Valid Until Date')).toBeInTheDocument();
    const salespersonNameInput = () => screen.getByText('Salesperson Name').closest('label')?.querySelector('input');
    const salespersonPhoneInput = () => screen.getByText('Salesperson Phone Number').closest('label')?.querySelector('input');
    expect(salespersonNameInput()).toHaveAttribute('readonly');
    expect(salespersonPhoneInput()).toHaveAttribute('readonly');
    const shopSelector = screen.getByRole('combobox', { name: 'Link Shop Profile (Optional)' });
    await waitFor(() => expect(apiSpy.mock.calls.some(([path]) => path === '/sales/shops')).toBe(true));
    const selectShop = async (optionName: string) => {
      fireEvent.click(shopSelector);
      fireEvent.click(await screen.findByRole('option', { name: new RegExp(optionName) }));
    };
    await selectShop('Manager Client.*Manager Project');
    await waitFor(() => {
      expect(salespersonNameInput()).toHaveValue('Assigned Manager');
      expect(salespersonPhoneInput()).toHaveValue('+91 9123456780');
    });
    expect(screen.getByText('Assigned Manager')).toBeInTheDocument();
    expect(screen.getByText('+91 9123456780')).toBeInTheDocument();
    await selectShop('Executive Client.*Executive Project');
    await waitFor(() => {
      expect(salespersonNameInput()).toHaveValue('Assigned Executive');
      expect(salespersonPhoneInput()).toHaveValue('+91 9234567890');
    });
    await selectShop('Other Client.*Other Project');
    await waitFor(() => {
      expect(salespersonNameInput()).toHaveValue('Custom Representative');
      expect(salespersonPhoneInput()).toHaveValue('+91 9876543210');
    });
    expect(screen.queryByLabelText('Working Days')).not.toBeInTheDocument();
    expect(screen.getByText('Description Points')).toBeInTheDocument();
    expect(screen.getAllByText(/0\.00/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Description 1'), {
      target: { value: 'Web design and development' },
    });
    fireEvent.change(screen.getByLabelText('Amount (INR) (Optional)'), {
      target: { value: '12000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Point/i }));
    fireEvent.change(screen.getByLabelText('Description 2'), {
      target: { value: 'Responsive implementation' },
    });
    expect(screen.getAllByText((text) => text.includes('12,000')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Saved Quotations/i }));
    await waitFor(() => {
      expect(screen.getByText('QT-2026-001')).toBeInTheDocument();
    });
    expect(screen.queryByText('QT-2026-002')).not.toBeInTheDocument();

    // Saved Quotations modal includes requested table data and date filters.
    expect(screen.getByRole('columnheader', { name: 'Shop Name' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Salesperson' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Total Project Amount' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Valid Until' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument();
    const yearFilter = screen.getByRole('combobox', { name: 'Filter quotation year' });
    expect(yearFilter).toHaveTextContent(String(new Date().getFullYear()));
    fireEvent.click(yearFilter);
    expect(screen.getByRole('option', { name: 'All Years' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '2099' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: '2099' }));
    expect(screen.getByText('QT-2026-002')).toBeInTheDocument();
    expect(screen.queryByText('QT-2026-001')).not.toBeInTheDocument();
    fireEvent.click(yearFilter);
    fireEvent.click(screen.getByRole('option', { name: 'All Years' }));
    const monthFilter = screen.getByRole('combobox', { name: 'Filter quotation month' });
    fireEvent.click(monthFilter);
    fireEvent.click(screen.getByRole('option', { name: 'January' }));
    expect(screen.getByText('QT-2026-002')).toBeInTheDocument();
    expect(screen.queryByText('QT-2026-001')).not.toBeInTheDocument();
    fireEvent.click(monthFilter);
    fireEvent.click(screen.getByRole('option', { name: 'All Months' }));

    // Filter saved quotations using Search box
    const searchInput = screen.getByLabelText('Search saved quotations');
    fireEvent.change(searchInput, { target: { value: 'Apollo Shop' } });
    expect(screen.getByText('QT-2026-002')).toBeInTheDocument();
    expect(screen.queryByText('QT-2026-001')).not.toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: 'Metro' } });
    expect(screen.getByText('QT-2026-001')).toBeInTheDocument();
    expect(screen.queryByText('QT-2026-002')).not.toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: '' } });

    // View, Edit and PDF actions are available in the Saved Quotations modal.
    expect(screen.getAllByRole('button', { name: 'View' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: 'Edit' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: 'PDF' }).length).toBeGreaterThanOrEqual(1);

    // View a saved quotation without closing the list or changing its search state.
    fireEvent.change(searchInput, { target: { value: 'Metro' } });
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    let dialog = screen.getAllByRole('dialog').at(-1)!;
    expect(dialog).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getAllByText('Example Company').length).toBeGreaterThanOrEqual(1));
    expect(within(dialog).getByText('contact@example.com')).toBeInTheDocument();
    expect(within(dialog).getByText('Bank: Example Bank')).toBeInTheDocument();
    expect(within(dialog).getByText('Account Number: 123456789')).toBeInTheDocument();
    expect(within(dialog).getByText('UPI Number: saved@upi')).toBeInTheDocument();
    expect(within(dialog).getByRole('img', { name: 'UPI QR code' })).toHaveAttribute('src', 'data:image/png;base64,iVBORw0KGgo=');
    expect(within(dialog).getByText(/#QT-2026-001 \| 01 Dec 2026/)).toBeInTheDocument();
    expect(within(dialog).getByText('Valid Until: 16 Dec 2026')).toBeInTheDocument();
    expect(within(dialog).getByText('buyer@example.com')).toBeInTheDocument();
    expect(within(dialog).getByText('25 Market Road')).toBeInTheDocument();
    expect(within(dialog).getByText('Shop: Metro Shop')).toBeInTheDocument();
    expect(within(dialog).getByText('Sales Consultant')).toBeInTheDocument();
    expect(within(dialog).getByText('+91 9000000000')).toBeInTheDocument();
    expect(within(dialog).getByText('Retail Portal')).toBeInTheDocument();
    expect(within(dialog).getByText('Project Timeline: 30 Days')).toBeInTheDocument();
    expect(within(dialog).getByText('Billing Suite Setup')).toBeInTheDocument();
    expect(within(dialog).getByText('Total Project Amount')).toBeInTheDocument();
    expect(within(dialog).getAllByText('₹45,000.00')).toHaveLength(2);
    expect(within(dialog).getAllByTestId('loopspring-infinity-logo')).toHaveLength(1);
    expect(within(dialog).queryByText('Authorized Signatory')).not.toBeInTheDocument();
    expect(within(dialog).getByText('QUOTATION')).toBeInTheDocument();
    const downloadBtn = within(dialog).getByRole('button', { name: /Download PDF/i });
    expect(downloadBtn).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();

    fireEvent.click(downloadBtn);
    await waitFor(() => {
      expect(dlSpy).toHaveBeenCalledWith('/sales/quotations/q1/pdf');
      expect(saveSpy).toHaveBeenCalled();
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByLabelText('Search saved quotations')).toHaveValue('Metro');
    expect(salespersonNameInput()).toHaveValue('Custom Representative');
    expect(screen.getByLabelText('Description 1')).toHaveValue('Web design and development');

    // A different saved row renders its own saved fields and points, then returns to the same list.
    fireEvent.change(searchInput, { target: { value: '' } });
    fireEvent.click(yearFilter);
    fireEvent.click(screen.getByRole('option', { name: '2099' }));
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    dialog = screen.getAllByRole('dialog').at(-1)!;
    await waitFor(() => expect(within(dialog).getByText('Apollo Analytics')).toBeInTheDocument());
    await waitFor(() => expect(within(dialog).getByText('UPI Number: apollo@okaxis')).toBeInTheDocument());
    expect(within(dialog).getByText('Shop: Apollo Shop')).toBeInTheDocument();
    expect(within(dialog).getByText('Apollo Consultant')).toBeInTheDocument();
    expect(within(dialog).getByText('+91 9888877777')).toBeInTheDocument();
    expect(within(dialog).getByText('Project Timeline: 60 Days')).toBeInTheDocument();
    expect(within(dialog).getByText('Apollo saved description')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(yearFilter).toHaveTextContent('2099');
    expect(screen.getByText('QT-2026-002')).toBeInTheDocument();

    // Edit button loads quotation into editor and saves updates via PATCH on existing ID
    window.scrollTo = vi.fn();
    fireEvent.click(yearFilter);
    fireEvent.click(screen.getByRole('option', { name: String(new Date().getFullYear()) }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    const clientInput = screen.getByDisplayValue('Metro Traders');
    expect(clientInput).toBeInTheDocument();
    fireEvent.change(clientInput, { target: { value: 'Metro Traders Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Saved Quotation' }));

    await waitFor(() => {
      expect(screen.getByText(/Quotation #QT-2026-001 updated cleanly/i)).toBeInTheDocument();
    });
    const updateCall = apiSpy.mock.calls.find(([path, init]) => path === '/sales/quotations/q1' && init?.method === 'PATCH');
    const updatePayload = JSON.parse(String(updateCall?.[1]?.body));
    expect(updatePayload.validUntil).toBe('2026-12-16');
    expect(updatePayload.clientEmail).toBe('buyer@example.com');
    expect(updatePayload.clientAddress).toBe('25 Market Road');
    expect(updatePayload.projectAmount).toBe(45000);
    expect(updatePayload.salespersonName).toBe('Sales Consultant');
    expect(updatePayload.salespersonPhone).toBe('+91 9000000000');
    expect(updatePayload.projectName).toBe('Retail Portal');
    expect(updatePayload.projectTimeline).toBe('30 Days');
  }, 20000);

  it('hides Company Details from non-admin Settings users', () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'sales-manager',
        employeeId: 'emp-sales-manager',
        employeeCode: 'LS-SM-01',
        fullName: 'Sales Manager',
        email: 'sales@loopspring.in',
        role: 'SALES_MANAGER',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });
    renderWithProviders(<SettingsPage />);
    expect(screen.queryByText('Company Details')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Company Details|Edit Company Details/ })).not.toBeInTheDocument();
  });

  it('removes the specified quick actions from Admin Dashboard and preserves other navigation actions', async () => {
    useAuthStore.setState({
      accessToken: 'tok', refreshToken: 'ref',
      user: {
        id: 'admin', employeeId: null, employeeCode: 'LS-ADM-01', fullName: 'Admin User',
        email: 'admin@loopspring.in', role: 'ADMIN', mustChangePassword: false,
        themePref: 'light', notificationsEnabled: true,
      },
    });
    vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({
      kpis: { totalEmployees: 0, presentToday: 0, absentToday: 0, attendanceRate: 0, activeProjects: 0, onHoldProjects: 0, completedProjects: 0, totalShopProfiles: 0 },
      attendanceOverview: [], projectOverview: { onDevelopment: 0, onHold: 0, completed: 0, cancelled: 0 },
      salesOverview: { totalShops: 0, openAndDiscussed: 0, followUpsDue: 0, onDevelopment: 0, completed: 0 },
      recentActivities: [],
    });
    renderWithProviders(<AdminDashboardPage />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Executive Overview' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Add Employee' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Attendance' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Project' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Sales Project' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Sales Overview' })).not.toBeInTheDocument();
  });

  it('lets Admin edit company quotation details and previews the selected UPI QR image', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'admin-company',
        employeeId: null,
        employeeCode: 'LS-ADM-01',
        fullName: 'Admin User',
        email: 'admin@loopspring.in',
        role: 'ADMIN',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });
    const details = {
      id: 1,
      companyName: 'Example Company',
      companyEmail: 'billing@example.com',
      companyAddress: '1 Main Street',
      companyPhone: '+91 9876543210',
      bankName: 'Example Bank',
      accountHolderName: 'Example Company',
      accountNumber: '123456789',
      ifscCode: 'EXAM0001234',
      upiQrDataUrl: null,
      upiId: 'company@upi',
    };
    let companyFetchCount = 0;
    let failCompanyRefresh = false;
    let releaseCompanyRefresh: ((value: typeof details) => void) | null = null;
    const apiSpy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, init) => {
      if (path === '/settings/company-details' && init?.method === 'PATCH') {
        return JSON.parse(String(init.body));
      }
      if (path === '/settings/company-details') {
        companyFetchCount += 1;
        if (failCompanyRefresh) throw new Error('Network unavailable');
        if (companyFetchCount === 1) return details;
        return new Promise<typeof details>((resolve) => { releaseCompanyRefresh = resolve; });
      }
      if (path.startsWith('/admin/password-resets')) return { items: [] };
      return {};
    });
    renderWithProviders(<SettingsPage />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Company Details' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Edit Company Details' }));
    const companyNameInput = screen.getByLabelText('Company Name');
    fireEvent.change(companyNameInput, { target: { value: 'Unsaved Company Name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh page data' }));
    await waitFor(() => expect(companyFetchCount).toBe(2));
    const refreshingButton = screen.getByRole('button', { name: 'Refreshing page data' });
    expect(refreshingButton).toBeDisabled();
    fireEvent.click(refreshingButton);
    expect(companyFetchCount).toBe(2);
    await act(async () => { releaseCompanyRefresh?.({ ...details, companyName: 'Latest Backend Company' }); });
    await waitFor(() => expect(screen.getByText('Page data refreshed.')).toBeInTheDocument());
    expect(companyNameInput).toHaveValue('Unsaved Company Name');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Company Details' }));
    expect(screen.queryByLabelText('Branch Name')).not.toBeInTheDocument();
    const upiNumber = screen.getByLabelText('UPI Number');
    expect(upiNumber).not.toBeRequired();
    fireEvent.change(upiNumber, { target: { value: 'invalid-upi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Company Details' }));
    expect(screen.getByText('Enter a valid UPI ID such as name@upi')).toBeInTheDocument();
    fireEvent.change(upiNumber, { target: { value: 'merchant@okaxis' } });
    const qrFile = new File(['qr image data'], 'upi.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Upload UPI QR code'), { target: { files: [qrFile] } });
    await waitFor(() => expect(screen.getByAltText('UPI QR code preview')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Save Company Details' }));
    await waitFor(() => expect(screen.getByText('Company details updated successfully.')).toBeInTheDocument());
    const patchCall = apiSpy.mock.calls.find(([path, init]) => path === '/settings/company-details' && init?.method === 'PATCH');
    expect(patchCall).toBeDefined();
    expect(JSON.parse(String(patchCall?.[1]?.body)).upiQrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(JSON.parse(String(patchCall?.[1]?.body)).companyEmail).toBe('billing@example.com');
    expect(JSON.parse(String(patchCall?.[1]?.body)).upiId).toBe('merchant@okaxis');
    expect(JSON.parse(String(patchCall?.[1]?.body))).not.toHaveProperty('branchName');
    failCompanyRefresh = true;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh page data' }));
    await waitFor(() => expect(screen.getByText('Refresh failed. Please try again.')).toBeInTheDocument());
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
        <Route
          path="/dashboard/admin"
          element={
            <AppShell breadcrumbs={['Dashboard']}>
              <div>Admin Dashboard Content</div>
            </AppShell>
          }
        />
      </Routes>,
      '/office/employees'
    );

    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument();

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
    expect(mainContainer.className).toContain('min-h-0');
    expect(mainContainer.className).toContain('ls-main-scroll');
    expect(mainContainer.className).not.toContain('flex-col');
    expect(screen.getByTestId('app-main-content').className).toContain('min-h-max');
    mainContainer.scrollTop = 450;
    expect(mainContainer.scrollTop).toBe(450);

    fireEvent.click(screen.getByRole('link', { name: /Salary Management/i }));
    await waitFor(() => {
      expect(screen.getByText('Salary Page Content')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument();
    expect(screen.getByTestId('app-main-scroll').className).toContain('min-h-0');
    expect(screen.getByTestId('app-main-content')).toBeInTheDocument();
    expect(screen.getByTestId('app-main-scroll').scrollTop).toBe(0);

    fireEvent.click(screen.getByRole('link', { name: /^Dashboard$/i }));
    await waitFor(() => expect(screen.getByText('Admin Dashboard Content')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument();
  });

  it('shows the shared Back button only on inner pages and returns to the previous in-app page', async () => {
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

    function RouteProbe() {
      const location = useLocation();
      const navigate = useNavigate();
      return (
        <>
          <span data-testid="route-query">{location.search}</span>
          <button type="button" onClick={() => navigate(1)}>Browser forward</button>
        </>
      );
    }

    renderWithProviders(
      <Routes>
        <Route element={<PersistentShellLayout />}>
          <Route
            path="/office/employees"
            element={
              <>
                <RouteProbe />
                <Link to="/office/employees/employee-1">Open employee</Link>
                <div>Employee directory</div>
              </>
            }
          />
          <Route path="/office/employees/:id" element={<div>Employee details</div>} />
        </Route>
      </Routes>,
      '/office/employees?search=Ada&page=2'
    );

    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument();
    const mainScroll = screen.getByTestId('app-main-scroll');
    mainScroll.scrollTop = 275;
    fireEvent.scroll(mainScroll);
    fireEvent.click(screen.getByRole('link', { name: 'Open employee' }));
    await waitFor(() => expect(screen.getByText('Employee details')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    await waitFor(() => expect(screen.getByText('Employee directory')).toBeInTheDocument());
    expect(screen.getByTestId('route-query')).toHaveTextContent('?search=Ada&page=2');
    expect(screen.getByTestId('app-main-scroll').scrollTop).toBe(275);
    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Browser forward' }));
    await waitFor(() => expect(screen.getByText('Employee details')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument();
  });

  it('uses the parent page when an inner page has no earlier in-app history entry', async () => {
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
        <Route element={<PersistentShellLayout />}>
          <Route path="/office/employees" element={<div>Employee directory</div>} />
          <Route path="/office/employees/:id" element={<div>Employee details</div>} />
        </Route>
      </Routes>,
      '/office/employees/employee-1'
    );

    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    await waitFor(() => expect(screen.getByText('Employee directory')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Go back' })).not.toBeInTheDocument();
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

    renderWithProviders(<SalaryManagementPage />, '/office/salaries');

    await waitFor(() => {
      expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    });
    expect(screen.getByTestId('app-main-scroll').className).toContain('min-h-0');
    expect(screen.getByRole('table').parentElement?.className).toContain('overflow-y-hidden');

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
    // Columns: S.No(0), Name(1), Role(2), Base(3), Current Month Paid(4), Current Month Unpaid(5), Previous Balance(6), Status(7)
    expect(within(riyaCells[4]).getByRole('button', { name: /Edit current month salary/i })).toBeInTheDocument();
    expect(within(riyaCells[5]).queryByRole('button')).not.toBeInTheDocument();
    expect(within(riyaCells[6]).getByRole('button', { name: /Edit previous balance/i })).toBeInTheDocument();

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

    renderWithProviders(<EmployeeListPage />, '/office/employees');

    await waitFor(() => {
      expect(screen.getByText('Kiran Nair')).toBeInTheDocument();
      expect(screen.getByText('Meera Das')).toBeInTheDocument();
    });
    expect(screen.getByTestId('app-main-scroll').className).toContain('min-h-0');
    expect(screen.getByRole('table').parentElement?.className).toContain('overflow-y-hidden');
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

  it('formats 12-hour attendance times and disables automatic API polling while retaining manual refresh', async () => {
    expect(formatTime12Hour('00:15')).toBe('12:15 AM');
    expect(formatTime12Hour('09:30')).toBe('09:30 AM');
    expect(formatTime12Hour('12:00')).toBe('12:00 PM');
    expect(formatTime12Hour('18:30')).toBe('06:30 PM');
    expect(formatTime12Hour('09:24 AM')).toBe('09:24 AM');

    expect(defaultQueryOptions).not.toHaveProperty('refetchInterval');
    expect(defaultQueryOptions.staleTime).toBe(0);
    expect(defaultQueryOptions.refetchOnMount).toBe('always');
    expect(defaultQueryOptions.refetchOnWindowFocus).toBe(false);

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
      expect(callCount).toBeGreaterThanOrEqual(1);
      const initialCallCount = callCount;

      // Search should not trigger an automatic refresh.
      const searchBox = screen.getByPlaceholderText('Search employee...') as HTMLInputElement;
      fireEvent.change(searchBox, { target: { value: 'Ananya' } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(100);
      });
      const countAfterSearch = callCount;

      await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
      expect(callCount).toBe(countAfterSearch);
      expect(searchBox.value).toBe('Ananya');

      // Explicit manual refresh remains available.
      await act(async () => {
        await qc.refetchQueries({ type: 'active' });
      });
      expect(callCount).toBeGreaterThan(countAfterSearch);
      expect(callCount).toBeGreaterThan(initialCallCount);
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });

  it('fetches latest page data again when returning to a previously visited page', async () => {
    useAuthStore.setState({
      accessToken: 'tok', refreshToken: 'ref',
      user: {
        id: 'u-adm', employeeId: null, employeeCode: 'LS-ADM-01', fullName: 'Admin User',
        email: 'admin@ls.in', role: 'ADMIN', mustChangePassword: false,
        themePref: 'light', notificationsEnabled: true,
      },
    });
    const employeesApi = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({ items: [] });
    const qc = new QueryClient({ defaultOptions: { queries: { ...defaultQueryOptions, retry: false } } });

    function RouteNavigation() {
      const navigate = useNavigate();
      return <button onClick={() => navigate('/away')}>Navigate away</button>;
    }

    function AwayPage() {
      const navigate = useNavigate();
      return <button onClick={() => navigate('/employees')}>Return to employees</button>;
    }

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/employees']}>
          <Routes>
            <Route path="/employees" element={<><RouteNavigation /><EmployeeListPage /></>} />
            <Route path="/away" element={<AwayPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => expect(employeesApi).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Navigate away' }));
    fireEvent.click(screen.getByRole('button', { name: 'Return to employees' }));
    await waitFor(() => expect(employeesApi).toHaveBeenCalledTimes(2));
    expect(employeesApi.mock.calls[0][0]).toContain('/office/employees');
    expect(employeesApi.mock.calls[1][0]).toContain('/office/employees');

    const searchInput = screen.getByPlaceholderText('Search by ID, name, email, or phone...');
    fireEvent.change(searchInput, { target: { value: 'Ananya' } });
    await waitFor(() => expect(employeesApi).toHaveBeenCalledTimes(3));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh page data' }));
    await waitFor(() => expect(employeesApi).toHaveBeenCalledTimes(4));
    expect(searchInput).toHaveValue('Ananya');
    expect(employeesApi.mock.calls[3][0]).toContain('search=Ananya');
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

  it('normalizes zero and positive Shop Profile estimate amounts and rejects negative values', async () => {
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-manager',
        employeeId: 'manager-employee-1',
        employeeCode: 'LS-MGR-01',
        fullName: 'Assigned Manager',
        email: 'manager@ls.in',
        role: 'SALES_MANAGER',
        mustChangePassword: false,
        themePref: 'light',
        notificationsEnabled: true,
      },
    });

    const initialShop: Record<string, unknown> = {
      id: 'shop-zero',
      shopName: 'Zero Estimate Shop',
      projectName: 'Zero Estimate Project',
      extraProjectAmount: '0.00',
      spokenTo: 'Owner',
      contactNumber: '9876543210',
      address: 'Test Address',
      status: 'Not Discussed',
      followUpRequired: false,
      followUpDate: null,
      lastEnquiredDate: '2026-12-01',
      clientRemark: '',
      salesPersonType: 'SALES_MANAGER',
      salesPersonEmployeeId: null,
      salesPersonName: '',
      isArchived: false,
      archivedAt: null,
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
      projectTotalAmount: 0,
      projectPaidAmount: 0,
      projectUnpaidAmount: 0,
    };
    let persistedShop = { ...initialShop };
    let createdShop: Record<string, unknown> | null = null;
    const patchBodies: Array<Record<string, unknown>> = [];
    const postBodies: Array<Record<string, unknown>> = [];
    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, options) => {
      if (path.startsWith('/sales/shops?')) {
        return {
          statusCounts: { ALL: createdShop ? 2 : 1, Open: createdShop ? 2 : 1 },
          items: createdShop ? [persistedShop, createdShop] : [persistedShop],
        };
      }
      if (path === '/sales/shops/shop-zero' && options?.method === 'PATCH') {
        const body = JSON.parse(String(options.body)) as Record<string, unknown>;
        patchBodies.push(body);
        persistedShop = {
          ...persistedShop,
          ...body,
          extraProjectAmount: `${Number(body.extraProjectAmount).toFixed(2)}`,
        };
        return persistedShop;
      }
      if (path === '/sales/shops' && options?.method === 'POST') {
        const body = JSON.parse(String(options.body)) as Record<string, unknown>;
        postBodies.push(body);
        createdShop = {
          ...initialShop,
          ...body,
          id: 'shop-positive',
          projectTotalAmount: Number(body.extraProjectAmount),
          projectPaidAmount: 0,
          projectUnpaidAmount: Number(body.extraProjectAmount),
          extraProjectAmount: `${Number(body.extraProjectAmount).toFixed(2)}`,
        };
        return createdShop;
      }
      return {};
    });

    renderWithProviders(<ShopProfilesPage />, '/sales/shops');
    await waitFor(() => expect(screen.getByText('Zero Estimate Shop')).toBeInTheDocument());

    const zeroShopRow = screen.getByText('Zero Estimate Shop').closest('tr')!;
    fireEvent.click(within(zeroShopRow).getByRole('button', { name: 'Edit' }));
    let dialog = screen.getByRole('dialog');
    let estimateInput = within(dialog).getByLabelText('Project Estimated Amount (INR)');
    expect(estimateInput).toHaveValue(0);
    fireEvent.change(estimateInput, { target: { value: '0.00' } });
    fireEvent.submit(dialog.querySelector('form')!);
    await waitFor(() => expect(patchBodies).toHaveLength(1));
    expect(patchBodies[0].extraProjectAmount).toBe(0);
    expect(JSON.parse(String(spy.mock.calls.find(([path]) => path === '/sales/shops/shop-zero')?.[1]?.body)).extraProjectAmount).toBe(0);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(within(screen.getByText('Zero Estimate Shop').closest('tr')!).getByRole('button', { name: 'Edit' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Project Estimated Amount (INR)')).toHaveValue(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Add Shop' }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Project Estimated Amount (INR)')).toHaveValue(0);
    fireEvent.change(within(dialog).getByLabelText('Shop / Company Name'), {
      target: { value: 'Positive Estimate Shop' },
    });
    fireEvent.change(within(dialog).getByLabelText('Project Name'), {
      target: { value: 'Positive Estimate Project' },
    });
    fireEvent.change(within(dialog).getByLabelText('Spoken To'), {
      target: { value: 'Owner' },
    });
    fireEvent.change(within(dialog).getByLabelText('Contact Number'), {
      target: { value: '9876543210' },
    });
    estimateInput = within(dialog).getByLabelText('Project Estimated Amount (INR)');
    fireEvent.change(estimateInput, { target: { value: '-0.01' } });
    fireEvent.submit(dialog.querySelector('form')!);
    expect(await within(dialog).findByText('Project Estimated Amount must be at least 0')).toBeInTheDocument();
    expect(postBodies).toHaveLength(0);

    fireEvent.change(estimateInput, { target: { value: '123.45' } });
    fireEvent.submit(dialog.querySelector('form')!);
    await waitFor(() => expect(postBodies).toHaveLength(1));
    expect(postBodies[0].extraProjectAmount).toBe(123.45);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const createdRow = screen.getByText('Positive Estimate Shop').closest('tr')!;
    expect(createdRow).toHaveTextContent('₹123.45');
    fireEvent.click(within(screen.getByText('Positive Estimate Shop').closest('tr')!).getByRole('button', { name: 'Edit' }));
    expect(within(screen.getByRole('dialog')).getByLabelText('Project Estimated Amount (INR)')).toHaveValue(123.45);
  });

  it('submits an optional estimate with a Sales Executive shop submission', async () => {
    const spy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({ id: 'exec-estimate-one' });
    const submitted = vi.fn();
    renderWithProviders(<SubmitNewShopModal open onClose={() => {}} onSubmitted={submitted} />);
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Shop / Company Name'), { target: { value: 'Executive Estimate Shop' } });
    fireEvent.change(within(dialog).getByLabelText('Project / Requirement'), { target: { value: 'Estimate Project' } });
    fireEvent.change(within(dialog).getByLabelText('Contact Number'), { target: { value: '9000012345' } });
    fireEvent.change(within(dialog).getByLabelText('Shop Address'), { target: { value: 'Kochi' } });
    fireEvent.change(within(dialog).getByLabelText('Project Estimated Amount (INR)'), { target: { value: '50000' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit for Review' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith('/sales/executive-shops', expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('"extraProjectAmount":50000'),
    })));
    await waitFor(() => expect(submitted).toHaveBeenCalledOnce());
  });

  it('views Sales History details and records a payment exactly once', async () => {
    useAuthStore.setState({
      accessToken: 'tok', refreshToken: 'ref',
      user: { id: 'u-adm', employeeId: null, employeeCode: 'LS-ADM-01', fullName: 'Admin User', email: 'admin@ls.in', role: 'ADMIN', mustChangePassword: false, themePref: 'light', notificationsEnabled: true },
    });
    let paid = 100;
    const transactions: Array<Record<string, unknown>> = [{ id: 'payment-one', transactionDate: todayIso(), amount: 100, paymentMode: 'UPI', description: 'First payment', recordedBy: 'Accounts' }];
    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, options) => {
      if (path.startsWith('/sales/history?')) return { items: [{ id: 'hist-shop', shopName: 'History Shop', projectName: 'History Project', spokenTo: 'Owner', contactNumber: '9000000050', address: 'Kochi', status: 'Completed', followUpRequired: false, followUpDate: '2026-12-20', lastEnquiredDate: '2026-12-01', clientRemark: 'Saved note', salesPersonType: 'SALES_MANAGER', salesPersonEmployeeId: null, salesPersonName: 'Assigned Manager', salesPersonLabel: 'Assigned Manager', extraProjectAmount: 500, projectStatus: 'Completed', projectTotalAmount: 1500, projectPaidAmount: paid, projectUnpaidAmount: 1500 - paid, isArchived: true, archivedAt: '2026-12-02', createdAt: '2026-12-01', updatedAt: '2026-12-02' }], page: 1, pageSize: 10, totalRecords: 1, totalPages: 1 };
      if (path === '/sales/shops/hist-shop') return { shop: { id: 'hist-shop', shopName: 'History Shop', projectName: 'History Project', spokenTo: 'Owner', contactNumber: '9000000050', address: 'Kochi', status: 'Completed', followUpDate: '2026-12-20', lastEnquiredDate: '2026-12-01', clientRemark: 'Saved note', salesPersonLabel: 'Assigned Manager', projectTotalAmount: 1500, projectPaidAmount: paid, projectUnpaidAmount: 1500 - paid, extraProjectAmount: 500 }, projects: [{ id: 'hist-project', name: 'History Project', description: 'Saved project details', status: 'Completed', startDate: null, estimatedEndDate: null, projectAmount: 1000, extraProjectAmount: 500, paidAmount: paid }] };
      if (path === '/sales/shops/hist-shop/transactions' && options?.method === 'POST') {
        const body = JSON.parse(String(options.body));
        paid += Number(body.amount);
        transactions.push({ id: 'payment-two', transactionDate: body.transactionDate, amount: body.amount, paymentMode: body.paymentMode, description: body.description, recordedBy: 'Admin User' });
        return { transaction: transactions[1] };
      }
      if (path === '/sales/shops/hist-shop/transactions') return transactions;
      return {};
    });
    renderWithProviders(<SalesHistoryPage />, '/sales/history');
    await waitFor(() => expect(screen.getByText('History Shop')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'View History Shop' }));
    const viewDialog = await screen.findByRole('dialog');
    await waitFor(() => expect(spy).toHaveBeenCalledWith('/sales/shops/hist-shop'));
    await waitFor(() => expect(spy).toHaveBeenCalledWith('/sales/shops/hist-shop/transactions'));
    expect(within(viewDialog).getByText('Saved project details')).toBeInTheDocument();
    expect(within(viewDialog).getByText('Extra Estimated Amount: ₹500')).toBeInTheDocument();
    expect(within(viewDialog).getByText('First payment')).toBeInTheDocument();
    expect(within(viewDialog).getAllByRole('row')).toHaveLength(2);
    fireEvent.click(within(viewDialog).getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: 'Add payment for History Shop' }));
    const paymentDialog = screen.getByRole('dialog');
    expect(within(paymentDialog).getByLabelText('Payment Date')).toHaveValue(todayIso());
    fireEvent.change(within(paymentDialog).getByLabelText('Amount (INR)'), { target: { value: '250' } });
    fireEvent.change(within(paymentDialog).getByLabelText('Description / Remarks (Optional)'), { target: { value: 'Second payment' } });
    const paymentForm = paymentDialog.querySelector('form')!;
    fireEvent.submit(paymentForm);
    fireEvent.submit(paymentForm);
    await waitFor(() => expect(spy.mock.calls.filter(([path, options]) => path === '/sales/shops/hist-shop/transactions' && options?.method === 'POST')).toHaveLength(1));
    expect(paid).toBe(350);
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
      if (path.startsWith('/sales/shops/') && path.endsWith('/reopen')) return { id: 's-hist', status: 'Open' };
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
              salesPersonLabel: 'Arjun Nair',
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
              salesPersonLabel: 'Manager Employee Name',
              projectTotalAmount: 10500,
              projectPaidAmount: 2500,
              projectUnpaidAmount: 8000,
              projectStatus: 'Closed',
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

    renderWithProviders(<ShopProfilesPage />, '/sales/shops');
    await waitFor(() => expect(screen.getByText('Metro Mart')).toBeInTheDocument());
    expect(screen.getByTestId('app-main-scroll').className).toContain('min-h-0');
    expect(screen.getByRole('table').parentElement?.className).toContain('overflow-y-hidden');

    // Shop totals are separated into independently sortable currency columns.
    expect(screen.getByRole('columnheader', { name: 'Sales Person' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Estimated Amount/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Paid Amount/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Balance Amount/ })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Client Remark' })).not.toBeInTheDocument();
    expect(screen.getByText('Arjun Nair')).toBeInTheDocument();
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
    expect(within(addDialog).getByLabelText(/Project Estimated Amount \(INR\)/i)).toBeInTheDocument();
    const managerRadio = within(addDialog).getByRole('radio', { name: 'Sales Manager' }) as HTMLInputElement;
    expect(managerRadio.checked).toBe(true);
    fireEvent.click(within(addDialog).getByRole('radio', { name: 'Other' }));
    expect(within(addDialog).getByLabelText(/Sales Person Name/i)).toBeInTheDocument();

    // Check SalesHistoryPage omits 'Closed' filter option yet renders legacy 'Closed' row cleanly
    cleanup();
    renderWithProviders(<SalesHistoryPage />);
    await waitFor(() => expect(screen.getByText('Legacy Closed Shop')).toBeInTheDocument());
    for (const header of ['Shop Name', 'Sales Person', 'Contact Number', 'Spoken To', 'Follow-up Date', 'Estimated Amount', 'Paid Amount', 'Balance Amount', 'Project Status', 'Actions']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(screen.getByText('Manager Employee Name')).toBeInTheDocument();
    expect(screen.getByText('9999999999')).toBeInTheDocument();
    expect(screen.getByText(/10,500/)).toBeInTheDocument();
    expect(screen.getByText(/2,500/)).toBeInTheDocument();
    expect(screen.getByText(/8,000/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Filter history year' })).toHaveTextContent(String(new Date().getFullYear()));
    fireEvent.click(screen.getByRole('combobox', { name: 'Filter historical outcome' }));
    const histListbox = screen.getByRole('listbox', { name: 'Filter historical outcome' });
    expect(within(histListbox).queryByRole('option', { name: 'Closed' })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    const reopenDialog = screen.getByRole('dialog');
    expect(within(reopenDialog).getByLabelText(/Extra Project Amount/i)).toHaveValue(null);
    expect(within(reopenDialog).getByLabelText(/Extra Project Description/i)).toHaveValue('');
    fireEvent.change(within(reopenDialog).getByLabelText(/Extra Project Amount/i), { target: { value: '1250' } });
    fireEvent.change(within(reopenDialog).getByLabelText(/Extra Project Description/i), { target: { value: 'Reopen UI work' } });
    fireEvent.click(within(reopenDialog).getByRole('button', { name: 'Reopen' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith(
      '/sales/shops/s-hist/reopen',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ extraProjectAmount: 1250, extraProjectDescription: 'Reopen UI work' }) })
    ));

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

  it('supports On Hold Project Amount, On Development table columns, Project History restrictions, and Project Details Transactions tab', async () => {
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

    // 1. OnHoldProjectsPage Move to Development keeps its existing amount and asks only for dates/team.
    renderWithProviders(<OnHoldProjectsPage />);
    await waitFor(() => expect(screen.getByText('Hold ERP')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Create Project/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Move to Development' }));
    const moveDialog = screen.getByRole('dialog');
    expect(within(moveDialog).queryByLabelText(/Project Amount/i)).not.toBeInTheDocument();
    fireEvent.click(within(moveDialog).getByRole('checkbox'));
    fireEvent.click(within(moveDialog).getByRole('button', { name: /Confirm & Activate/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        '/projects/p-hold/move-to-development',
        expect.objectContaining({
          method: 'POST',
          body: expect.not.stringContaining('"projectAmount"'),
        })
      );
    });

    // 2. ActiveProjectsPage renders table with financial columns
    cleanup();
    renderWithProviders(<ActiveProjectsPage />, '/projects/active');
    await waitFor(() => expect(screen.getByText('Active POS')).toBeInTheDocument());
    expect(screen.getByTestId('app-main-scroll').className).toContain('min-h-0');
    expect(screen.getByTestId('app-main-scroll').className).toContain('overflow-y-auto');
    expect(screen.getByRole('table').parentElement?.className).toContain('overflow-y-hidden');
    expect(screen.getByRole('navigation', { name: 'Table pagination' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Total Amount' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Paid Amount' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Unpaid Amount' })).toBeInTheDocument();
    const openProjectButton = screen.getByRole('button', {
      name: 'Open project and tasks for Active POS',
    });
    expect(openProjectButton).toHaveAttribute('title', 'Open project and tasks for Active POS');
    expect(openProjectButton.querySelector('.material-symbols-outlined')).toHaveTextContent(
      'folder_open'
    );
    const editProjectButton = screen.getByRole('button', {
      name: 'Edit development project Active POS',
    });
    expect(editProjectButton).toHaveAttribute('title', 'Edit development project Active POS');
    expect(editProjectButton.querySelector('.material-symbols-outlined')).toHaveTextContent('edit');
    expect(screen.queryByRole('button', { name: 'Cancel Project' })).not.toBeInTheDocument();
    fireEvent.click(editProjectButton);
    const projectEditDialog = screen.getByRole('dialog');
    expect(within(projectEditDialog).getByLabelText('Project Name')).toHaveValue('Active POS');
    expect(within(projectEditDialog).getByLabelText('Client / Shop Name')).toHaveValue('Beta Retail');
    expect(within(projectEditDialog).queryByText('Development Assigned / Project Team')).not.toBeInTheDocument();
    expect(within(projectEditDialog).queryByLabelText(/Project Team/i)).not.toBeInTheDocument();
    fireEvent.click(within(projectEditDialog).getByRole('button', { name: 'Save Project' }));
    await waitFor(() => {
      const updateCall = spy.mock.calls.find(([path]) => path === '/projects/p-act');
      expect(updateCall).toBeDefined();
      expect(JSON.parse(String(updateCall?.[1]?.body))).not.toHaveProperty('developerIds');
    });
    expect(screen.getByText('₹40,000')).toBeInTheDocument();
    expect(screen.getByText('₹25,000')).toBeInTheDocument();

    // 3. ProjectHistoryPage keeps historical details but does not expose restore to development.
    cleanup();
    sessionStorage.removeItem('loopspring:project-history');
    renderWithProviders(<ProjectHistoryPage />);
    await waitFor(() => expect(screen.getByText('Finished Portal')).toBeInTheDocument());
    expect(screen.getByRole('combobox', { name: 'Filter project history year' })).toHaveTextContent(String(new Date().getFullYear()));
    expect(screen.getByRole('button', { name: 'Completed but Unpaid' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move to Development' })).not.toBeInTheDocument();
    /* fireEvent.click(screen.getByRole('button', { name: 'Move to Development' }));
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

    */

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
    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Payment/i }));
    const payDialog = screen.getByRole('dialog');
    expect(within(payDialog).queryByRole('button', { name: 'Deduction' })).not.toBeInTheDocument();
    expect(within(payDialog).getByRole('button', { name: /Save Payment/i })).toBeInTheDocument();
    fireEvent.change(within(payDialog).getByLabelText(/Amount \(INR\)/i), {
      target: { value: '20000' },
    });
    fireEvent.click(within(payDialog).getByRole('button', { name: /Save Payment/i }));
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

  it('records one Shop Profile payment and refreshes its transaction list', async () => {
    useAuthStore.setState({
      accessToken: 'tok', refreshToken: 'ref',
      user: { id: 'u-adm', employeeId: null, employeeCode: 'LS-ADM-01', fullName: 'Admin User', email: 'admin@ls.in', role: 'ADMIN', mustChangePassword: false, themePref: 'light', notificationsEnabled: true },
    });
    let savedTransactions: Array<Record<string, unknown>> = [];
    const postSpy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, options) => {
      if (path.startsWith('/sales/shops?')) return { items: [{ id: 'shop-pay', shopName: 'Payment Shop', projectName: 'Payment Project', spokenTo: 'Owner', contactNumber: '9876543210', address: '', status: 'On Development', followUpDate: null, lastEnquiredDate: todayIso(), clientRemark: '', extraProjectAmount: '0.00', projectTotalAmount: 1000, projectPaidAmount: 0, projectUnpaidAmount: 1000 }], statusCounts: { ALL: 1 }, totalRecords: 1, totalPages: 1 };
      if (path === '/sales/shops/shop-pay/transactions' && options?.method === 'POST') {
        const body = JSON.parse(String(options.body));
        savedTransactions = [{ id: 'tx-one', projectId: 'project-pay', transactionDate: body.transactionDate, transactionType: 'Payment', amount: body.amount, paymentMode: body.paymentMode, description: body.description, referenceNumber: '', recordedBy: 'Admin' }];
        return { transaction: savedTransactions[0] };
      }
      if (path === '/projects/project-pay/transactions/tx-one' && options?.method === 'PATCH') {
        const body = JSON.parse(String(options.body));
        savedTransactions = [{ ...savedTransactions[0], ...body }];
        return { transaction: savedTransactions[0] };
      }
      if (path === '/projects/project-pay/transactions/tx-one' && options?.method === 'DELETE') {
        savedTransactions = [];
        return { deleted: true };
      }
      if (path === '/sales/shops/shop-pay/transactions') return savedTransactions;
      return {};
    });
    renderWithProviders(<ShopProfilesPage />, '/sales/shops');
    await waitFor(() => expect(screen.getByText('Payment Shop')).toBeInTheDocument());
    fireEvent.click(within(screen.getByText('Payment Shop').closest('tr')!).getByRole('button', { name: 'View' }));
    expect(await screen.findByText('Transactions')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Payment' }));
    const paymentDate = screen.getByLabelText('Payment Date');
    const dialog = paymentDate.closest('[role="dialog"]') as HTMLElement;
    expect(paymentDate).toHaveValue(todayIso());
    fireEvent.change(within(dialog).getByLabelText('Amount (INR)'), { target: { value: '150' } });
    fireEvent.change(within(dialog).getByLabelText('Description / Remarks (Optional)'), { target: { value: 'Initial payment' } });
    const form = dialog.querySelector('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(postSpy.mock.calls.filter(([path, opts]) => path === '/sales/shops/shop-pay/transactions' && opts?.method === 'POST')).toHaveLength(1));
    expect(await screen.findByText('Initial payment')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
    let paymentRow = screen.getByText('Initial payment').closest('tr')!;
    fireEvent.click(within(paymentRow).getByRole('button', { name: 'Edit' }));
    let editDialog = screen.getByLabelText('Amount (INR)').closest('[role="dialog"]') as HTMLElement;
    fireEvent.change(within(editDialog).getByLabelText('Amount (INR)'), { target: { value: '175' } });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(postSpy).toHaveBeenCalledWith('/projects/project-pay/transactions/tx-one', expect.objectContaining({ method: 'PATCH', body: expect.stringContaining('175') })));
    expect(await screen.findByText('Initial payment')).toBeInTheDocument();
    paymentRow = screen.getByText('Initial payment').closest('tr')!;
    fireEvent.click(within(paymentRow).getByRole('button', { name: 'Delete' }));
    const deleteDialog = screen.getByText(/Delete the payment of/).closest('[role="dialog"]') as HTMLElement;
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Delete Payment' }));
    await waitFor(() => expect(postSpy).toHaveBeenCalledWith('/projects/project-pay/transactions/tx-one', expect.objectContaining({ method: 'DELETE' })));
    expect(await screen.findByText('No payments recorded.')).toBeInTheDocument();
  });

  it('assigns a real Sales Manager employee on Shop Profile creation and restores it when editing', async () => {
    useAuthStore.setState({
      accessToken: 'tok', refreshToken: 'ref',
      user: {
        id: 'u-adm', employeeId: null, employeeCode: 'LS-ADM-01', fullName: 'Admin User',
        email: 'admin@ls.in', role: 'ADMIN', mustChangePassword: false,
        themePref: 'light', notificationsEnabled: true,
      },
    });
    const manager = { id: 'manager-employee-1', fullName: 'Actual Manager Name' };
    let savedShop: Record<string, unknown> | null = null;
    const spy = vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path, options) => {
      if (path === '/sales/managers') return { items: [manager] };
      if (path.startsWith('/sales/shops?')) return {
        items: savedShop ? [savedShop] : [], page: 1, pageSize: 10, totalRecords: savedShop ? 1 : 0,
        totalPages: 1, statusCounts: { ALL: savedShop ? 1 : 0 },
      };
      if (path === '/sales/shops' && options?.method === 'POST') {
        const body = JSON.parse(String(options.body));
        savedShop = {
          id: 'shop-created', ...body, salesPersonType: 'SALES_MANAGER',
          salesPersonEmployeeId: manager.id, salesPersonName: manager.fullName,
          salesPersonLabel: manager.fullName, projectTotalAmount: 0, projectPaidAmount: 0,
          projectUnpaidAmount: 0, createdAt: '2026-12-08', updatedAt: '2026-12-08',
        };
        return savedShop;
      }
      return {};
    });

    renderWithProviders(<ShopProfilesPage />, '/sales/shops');
    fireEvent.click(await screen.findByRole('button', { name: /Add Shop/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Shop \/ Company Name/i), { target: { value: 'Manager Shop' } });
    fireEvent.change(within(dialog).getByLabelText(/Project Name/i), { target: { value: 'Manager Project' } });
    fireEvent.change(within(dialog).getByLabelText(/Spoken To/i), { target: { value: 'Shop Owner' } });
    fireEvent.change(within(dialog).getByLabelText(/Contact Number/i), { target: { value: '9876543210' } });
    expect((within(dialog).getByRole('radio', { name: 'Sales Manager' }) as HTMLInputElement).checked).toBe(true);
    const managerPicker = within(dialog).getByRole('combobox', { name: 'Assigned Sales Manager' });
    fireEvent.click(managerPicker);
    fireEvent.click(await screen.findByRole('option', { name: manager.fullName }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Shop' }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith('/sales/shops', expect.objectContaining({ method: 'POST' })));
    const postedBody = JSON.parse(String(spy.mock.calls.find(([path, options]) => path === '/sales/shops' && options?.method === 'POST')?.[1]?.body));
    expect(postedBody.salesPersonType).toBe('SALES_MANAGER');
    expect(postedBody.salesPersonEmployeeId).toBe(manager.id);
    await screen.findByText('Manager Shop');
    expect(screen.getAllByText('Actual Manager Name').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const editDialog = screen.getByRole('dialog');
    expect((within(editDialog).getByRole('radio', { name: 'Sales Manager' }) as HTMLInputElement).checked).toBe(true);
    expect(within(editDialog).getByRole('combobox', { name: 'Assigned Sales Manager' })).toHaveTextContent(manager.fullName);
  });

  it('keeps archived completed shops reachable from Shop Profiles and View Shop', async () => {
    sessionStorage.removeItem('loopspring:shop-profiles');
    useAuthStore.setState({
      accessToken: 'tok', refreshToken: 'ref',
      user: { id: 'u-adm', employeeId: null, employeeCode: 'LS-ADM-01', fullName: 'Admin User', email: 'admin@ls.in', role: 'ADMIN', mustChangePassword: false, themePref: 'light', notificationsEnabled: true },
    });
    const requests: string[] = [];
    vi.spyOn(apiClient, 'apiRequest').mockImplementation(async (path) => {
      requests.push(path);
      if (path.startsWith('/sales/shops?') && path.includes('archived=true')) return { items: [{ id: 'shop-done', shopName: 'Completed Shop', projectName: 'Completed Project', spokenTo: 'Owner', contactNumber: '9876543210', address: 'Test address', status: 'Completed', followUpDate: null, lastEnquiredDate: todayIso(), clientRemark: 'Completed details', extraProjectAmount: '500.00', projectTotalAmount: 10500, projectPaidAmount: 2500, projectUnpaidAmount: 8000 }], statusCounts: { ALL: 1, Completed: 1 }, totalRecords: 1, totalPages: 1 };
      if (path === '/sales/shops/shop-done/transactions') return [];
      if (path === '/sales/shops/shop-done') return { shop: {}, history: [] };
      return { items: [], statusCounts: { ALL: 0 }, totalRecords: 0, totalPages: 0 };
    });
    renderWithProviders(<ShopProfilesPage />, '/sales/shops');
    fireEvent.click(await screen.findByRole('button', { name: 'Show Archived Shops' }));
    await waitFor(() => expect(screen.getByText('Completed Shop')).toBeInTheDocument());
    expect(requests.some((path) => path.startsWith('/sales/shops?') && path.includes('archived=true'))).toBe(true);
    expect(screen.getByText('Completed')).toBeInTheDocument();
    fireEvent.click(within(screen.getByText('Completed Shop').closest('tr')!).getByRole('button', { name: 'View' }));
    expect((await screen.findAllByText('Completed Project')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Completed details')).toBeInTheDocument();
    expect(screen.getByText(/Paid: ₹2,500/)).toBeInTheDocument();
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
    render(<><SerialNumberTable><thead><tr><th>Shop</th></tr></thead><tbody><tr><td>Second page row</td></tr></tbody></SerialNumberTable><PaginationBar page={2} totalRecords={12} onPageChange={onPageChange} itemLabel="items" /></>);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous page' })).not.toBeDisabled();
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Table pagination' })).toHaveAttribute('data-serial-offset', '10');
    expect(screen.getByRole('table').querySelector('.ls-serial-value')).toHaveTextContent('11');

    cleanup();
    const serialRows = (items: string[]) => <SerialNumberTable><thead><tr><th>Item</th></tr></thead><tbody>{items.map((item) => <tr key={item}><td>{item}</td></tr>)}</tbody></SerialNumberTable>;
    const sortedRows = render(serialRows(['A', 'B']));
    expect([...screen.getByRole('table').querySelectorAll('tbody tr')].map((row) => [(row as HTMLTableRowElement).cells[0].textContent, (row as HTMLTableRowElement).cells[1].textContent])).toEqual([['1', 'A'], ['2', 'B']]);
    sortedRows.rerender(serialRows(['B', 'A']));
    expect([...screen.getByRole('table').querySelectorAll('tbody tr')].map((row) => [(row as HTMLTableRowElement).cells[0].textContent, (row as HTMLTableRowElement).cells[1].textContent])).toEqual([['1', 'B'], ['2', 'A']]);

    // 2. ShopProfilesPage server pagination: loads page 1 (10 rows), navigates to page 2, preserves page after edit, resets on search change
    sessionStorage.removeItem('loopspring:shop-profiles');
    cleanup();
    useAuthStore.setState({
      accessToken: 'tok',
      refreshToken: 'ref',
      user: {
        id: 'u-manager',
        employeeId: 'manager-employee-1',
        employeeCode: 'LS-MGR-01',
        fullName: 'Assigned Manager',
        email: 'manager@ls.in',
        role: 'SALES_MANAGER',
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
          salesPersonLabel: 'Assigned Manager',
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
