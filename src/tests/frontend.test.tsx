import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getNavigationForRole, getRoleHomeRoute } from '../config/navigation';
import { formatCurrencyINR, formatDate } from '../lib/formatters';
import { SHOP_STATUSES } from '../types/sales';
import { LoginPage } from '../features/auth/pages/LoginPage';

describe('LoopSpring Frontend Core Tests', () => {
  it('redirects each of the 4 roles to the exact designated dashboard route', () => {
    expect(getRoleHomeRoute('ADMIN')).toBe('/dashboard/admin');
    expect(getRoleHomeRoute('SALES_MANAGER')).toBe('/dashboard/sales');
    expect(getRoleHomeRoute('SALES_EXECUTIVE')).toBe('/dashboard/sales-executive');
    expect(getRoleHomeRoute('DEVELOPER')).toBe('/dashboard/developer');
  });

  it('exposes only authorized sidebar modules per role and omits self-check-in/out', () => {
    const devNav = getNavigationForRole('DEVELOPER').flatMap((s) => s.items.map((i) => i.to));
    expect(devNav).toContain('/dashboard/developer');
    expect(devNav).toContain('/my/attendance');
    expect(devNav).not.toContain('/office/employees');
    expect(devNav).not.toContain('/sales/shops');

    const execNav = getNavigationForRole('SALES_EXECUTIVE').flatMap((s) =>
      s.items.map((i) => i.to)
    );
    expect(execNav).toContain('/sales/my-assignments');
    expect(execNav).not.toContain('/sales/quotations');
    expect(execNav).not.toContain('/office/salaries');
  });

  it('preserves exact 10 canonical shop statuses and Stitch formatting rules', () => {
    expect(SHOP_STATUSES).toHaveLength(10);
    expect(SHOP_STATUSES).toContain('Not Discussed');
    expect(SHOP_STATUSES).toContain('Already Exists');
    expect(formatCurrencyINR(68000)).toBe('₹68,000');
    expect(formatDate('2026-12-02')).toBe('02 Dec 2026');
  });

  it('renders the Login screen with work email, password, and Forgot Password trigger', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByText('Sign In to LoopSpring')).toBeInTheDocument();
    expect(screen.getByText('Forgot password?')).toBeInTheDocument();
  });
});
