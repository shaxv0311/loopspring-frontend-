import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatCurrencyINR, formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card, KpiCard } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import {
  DEFAULT_PAGE_SIZE,
  paginateItems,
  PaginationBar,
} from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { extractApiFieldErrors, type FieldErrors } from '../../../lib/validation';
import type {
  PreviousBalanceTransactionItem,
  SalaryPaymentHistoryItem,
  SalaryRecordRow,
} from '../../../types/office';

export function SalaryManagementPage() {
  const availableYears = useAvailableYears('salaries');
  const qc = useQueryClient();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [curHistPage, setCurHistPage] = useState(1);
  const [prevHistPage, setPrevHistPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setPage(1);
  }, [month, year, status, search]);

  // Current Month Salary Edit Modal state
  const [currentModalRow, setCurrentModalRow] = useState<SalaryRecordRow | null>(null);
  const [currentAction, setCurrentAction] = useState<'ADD' | 'DEDUCTION'>('ADD');
  const [currentAmountInput, setCurrentAmountInput] = useState('');
  const [currentNote, setCurrentNote] = useState('');
  const [currentFieldErrors, setCurrentFieldErrors] = useState<FieldErrors>({});

  // Previous Month Balance Edit Modal state (defaults to Add Adjustment / Payment)
  const [prevModalRow, setPrevModalRow] = useState<SalaryRecordRow | null>(null);
  const [prevAction, setPrevAction] = useState<'ADD' | 'DEDUCTION'>('ADD');
  const [prevAmountInput, setPrevAmountInput] = useState('');
  const [prevNote, setPrevNote] = useState('');
  const [prevFieldErrors, setPrevFieldErrors] = useState<FieldErrors>({});

  const queryKey = ['office', 'salaries', month, year, status, search, page] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => {
      const qs = new URLSearchParams({
        month: String(month),
        year: String(year),
        status,
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      return apiRequest<{
        summary: { totalEmployees: number; paid: number; unpaid: number; partial: number };
        rows: SalaryRecordRow[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/office/salaries?${qs.toString()}`);
    },
  });

  const currentHistoryQuery = useQuery({
    queryKey: ['office', 'salaries', 'current-history', currentModalRow?.id],
    queryFn: () =>
      apiRequest<{ items: SalaryPaymentHistoryItem[] }>(
        `/office/salaries/records/${currentModalRow?.id}/payments`
      ),
    enabled: Boolean(currentModalRow?.id),
  });

  const prevHistoryQuery = useQuery({
    queryKey: ['office', 'salaries', 'previous-history', prevModalRow?.id],
    queryFn: () =>
      apiRequest<{ items: PreviousBalanceTransactionItem[] }>(
        `/office/salaries/records/${prevModalRow?.id}/previous-transactions`
      ),
    enabled: Boolean(prevModalRow?.id),
  });

  const currentAdjustMutation = useMutation({
    mutationFn: () => {
      if (!currentModalRow) throw new Error('No employee selected');
      return apiRequest<SalaryRecordRow>(
        `/office/salaries/${currentModalRow.employeeId}/${year}/${month}/adjust-current`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: currentAction,
            amount: Number(currentAmountInput),
            note: currentNote,
          }),
        }
      );
    },
    onSuccess: () => {
      const empName = currentModalRow?.employeeName ?? '';
      setCurrentModalRow(null);
      setCurrentAmountInput('');
      setCurrentNote('');
      setFeedback({
        type: 'success',
        message: `Current month salary ${currentAction === 'DEDUCTION' ? 'deduction' : 'payment'} saved for ${empName}.`,
      });
      void qc.invalidateQueries({ queryKey: ['office', 'salaries'] });
    },
  });

  const prevAdjustMutation = useMutation({
    mutationFn: () => {
      if (!prevModalRow) throw new Error('No employee selected');
      return apiRequest<SalaryRecordRow>(
        `/office/salaries/${prevModalRow.employeeId}/${year}/${month}/adjust-previous`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: prevAction,
            amount: Number(prevAmountInput),
            note: prevNote,
          }),
        }
      );
    },
    onSuccess: () => {
      const empName = prevModalRow?.employeeName ?? '';
      setPrevModalRow(null);
      setPrevAmountInput('');
      setPrevNote('');
      setFeedback({
        type: 'success',
        message: `Previous month balance ${prevAction === 'DEDUCTION' ? 'deduction/revision' : 'adjustment'} saved for ${empName}.`,
      });
      void qc.invalidateQueries({ queryKey: ['office', 'salaries'] });
    },
  });

  const openCurrentModal = (row: SalaryRecordRow) => {
    currentAdjustMutation.reset();
    setCurrentFieldErrors({});
    setCurrentModalRow(row);
    setCurrentAction('ADD');
    setCurrentAmountInput('');
    setCurrentNote('');
  };

  const openPreviousModal = (row: SalaryRecordRow) => {
    prevAdjustMutation.reset();
    setPrevFieldErrors({});
    setPrevModalRow(row);
    setPrevAction('ADD');
    setPrevAmountInput('');
    setPrevNote('');
  };

  const handleCurrentSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!currentModalRow) return;
    const errs: FieldErrors = {};
    const num = Number(currentAmountInput);
    if (currentAmountInput.trim() === '' || Number.isNaN(num)) {
      errs.amount = 'Please enter a valid numeric amount';
    } else if (currentAction === 'DEDUCTION') {
      if (currentModalRow.paidAmount <= 0) {
        errs.amount = 'Paid amount is ₹0.00; no payment available for deduction';
      } else if (num <= 0 || num > currentModalRow.paidAmount) {
        errs.amount = `Deduction amount must be greater than ₹0 and at most ${formatCurrencyINR(currentModalRow.paidAmount)}`;
      }
    } else {
      if (currentModalRow.currentMonthBalance <= 0) {
        errs.amount = 'Unpaid balance is already ₹0.00; select Deduction to revise paid amount';
      } else if (num <= 0) {
        errs.amount = 'Additional payment amount must be greater than ₹0';
      } else if (num > currentModalRow.currentMonthBalance) {
        errs.amount = `Payment cannot exceed unpaid balance (${formatCurrencyINR(currentModalRow.currentMonthBalance)})`;
      }
    }
    if (Object.keys(errs).length > 0) {
      setCurrentFieldErrors(errs);
      return;
    }
    setCurrentFieldErrors({});
    currentAdjustMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setCurrentFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const handlePrevSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!prevModalRow) return;
    const errs: FieldErrors = {};
    const num = Number(prevAmountInput);
    const openingAmt = prevModalRow.previousOpeningBalance ?? prevModalRow.previousBalance;
    const adjustedAmt = prevModalRow.previousPaidAmount ?? 0;

    if (prevAmountInput.trim() === '' || Number.isNaN(num)) {
      errs.amount = 'Please enter a valid numeric amount';
    } else if (prevAction === 'DEDUCTION') {
      if (openingAmt <= 0) {
        errs.amount = 'Previous month opening balance is ₹0.00; deduction is not applicable';
      } else if (num < 0 || num > openingAmt || num === adjustedAmt) {
        errs.amount = `Revised adjusted amount must be between ₹0 and ${formatCurrencyINR(openingAmt)} and differ from ${formatCurrencyINR(adjustedAmt)}`;
      }
    } else {
      if (prevModalRow.previousBalance <= 0) {
        errs.amount = 'Remaining previous balance is ₹0.00; cannot add a negative balance';
      } else if (num <= 0) {
        errs.amount = 'Additional adjustment must be greater than ₹0';
      } else if (num > prevModalRow.previousBalance) {
        errs.amount = `Adjustment cannot exceed remaining balance (${formatCurrencyINR(prevModalRow.previousBalance)})`;
      }
    }
    if (Object.keys(errs).length > 0) {
      setPrevFieldErrors(errs);
      return;
    }
    setPrevFieldErrors({});
    prevAdjustMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setPrevFieldErrors(parsed.fieldErrors);
      },
    });
  };

  // Live preview calculations for Current Month Modal
  const curEntered = Number(currentAmountInput || 0);
  const curPreviewPaid = currentModalRow
    ? currentAction === 'DEDUCTION'
      ? Math.max(0, currentModalRow.paidAmount - curEntered)
      : currentModalRow.paidAmount + curEntered
    : 0;
  const curPreviewUnpaid = currentModalRow ? currentModalRow.baseSalary - curPreviewPaid : 0;

  // Live preview calculations for Previous Month Modal
  const prevOpening = prevModalRow
    ? (prevModalRow.previousOpeningBalance ?? prevModalRow.previousBalance)
    : 0;
  const prevAdjusted = prevModalRow ? (prevModalRow.previousPaidAmount ?? 0) : 0;
  const prevEntered = Number(prevAmountInput || 0);
  const prevPreviewAdjusted = prevModalRow
    ? prevAction === 'DEDUCTION'
      ? prevEntered
      : prevAdjusted + prevEntered
    : 0;
  const prevPreviewRemaining = prevOpening - prevPreviewAdjusted;

  return (
    <AppShell breadcrumbs={['Office Management', 'Salary Management']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Salary Management</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
          Manage Current Month Unpaid Balance and Previous Month Balance separately with full audit
          transaction ledgers.
        </p>
      </div>

      {data && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
          <KpiCard label="Total Employees" value={data.summary.totalEmployees} icon="groups" />
          <KpiCard
            label="Paid"
            value={data.summary.paid}
            icon="check_circle"
            accentClass="bg-success-light text-success-text"
            valueClass="text-success-text"
          />
          <KpiCard
            label="Unpaid"
            value={data.summary.unpaid}
            icon="pending"
            accentClass="bg-danger-light text-danger-text"
            valueClass="text-danger-text"
          />
          <KpiCard
            label="Partial Payment"
            value={data.summary.partial}
            icon="pie_chart"
            accentClass="bg-warning-light text-warning-text"
            valueClass="text-warning-text"
          />
        </section>
      )}

      <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
        <div className="relative flex items-center w-full sm:w-72">
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary absolute left-md pointer-events-none">
            search
          </span>
          <input
            type="search"
            placeholder="Search employee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated pl-2xl pr-md py-sm text-body-md"
          />
        </div>
        <div className="flex flex-wrap items-center gap-sm w-full sm:w-auto">
          <div className="w-36">
            <ResponsiveSelect
              ariaLabel="Filter month"
              value={String(month)}
              onChange={(v) => setMonth(Number(v))}
              options={Array.from({ length: 12 }, (_, i) => ({
                value: String(i + 1),
                label: new Date(2026, i, 1).toLocaleString('en-US', { month: 'long' }),
              }))}
            />
          </div>
          <div className="w-28">
            <ResponsiveSelect
              ariaLabel="Filter year"
              value={String(year)}
              onChange={(v) => setYear(Number(v))}
              options={availableYears.map((y) => ({
                value: String(y),
                label: String(y),
              }))}
            />
          </div>
          <div className="w-44">
            <ResponsiveSelect
              ariaLabel="Filter payment status"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'ALL', label: 'All Payment Statuses' },
                { value: 'Paid', label: 'Paid' },
                { value: 'Unpaid', label: 'Unpaid' },
                { value: 'Partial', label: 'Partial' },
              ]}
            />
          </div>
        </div>
      </Card>

      {feedback && (
        <div
          className={`px-lg py-sm rounded-lg border text-body-sm flex items-center justify-between ${
            feedback.type === 'error'
              ? 'bg-danger-light/50 border-danger text-danger-text'
              : 'bg-success-light/50 border-success text-success-text'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline text-label-sm">
            Dismiss
          </button>
        </div>
      )}

      {isLoading && <LoadingSkeleton rows={5} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto overflow-y-hidden">
            <SerialNumberTable className="w-full text-left border-collapse ls-table">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Employee Name</th>
                  <th className="px-lg py-md text-label-md">Role</th>
                  <th className="px-lg py-md text-label-md text-right">Base Salary</th>
                  <th className="px-lg py-md text-label-md text-right">Current Month Paid</th>
                  <th className="px-lg py-md text-label-md text-right">Current Month Unpaid</th>
                  <th className="px-lg py-md text-label-md text-right">Previous Month Balance</th>
                  <th className="px-lg py-md text-label-md">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {data.rows.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-light-elevated/60">
                      <td className="px-lg py-md font-medium">{row.employeeName}</td>
                      <td className="px-lg py-md text-light-on-surface-secondary">
                        {row.role.replace('_', ' ')}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums">
                        {formatCurrencyINR(row.baseSalary)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums font-medium">
                        <div className="inline-flex items-center justify-end gap-xs">
                          <span>{formatCurrencyINR(row.paidAmount)}</span>
                          <button
                            type="button"
                            title="Edit Current Month Salary"
                            aria-label={`Edit current month salary for ${row.employeeName}`}
                            onClick={() => openCurrentModal(row)}
                            className="inline-flex items-center justify-center p-1 rounded text-office-accent hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              edit
                            </span>
                          </button>
                        </div>
                      </td>
                      <td className="px-lg py-md text-right tabular-nums font-medium">
                        {formatCurrencyINR(row.currentMonthBalance)}
                      </td>
                      <td className="px-lg py-md text-right tabular-nums font-medium">
                        <div className="inline-flex items-center justify-end gap-xs">
                          <span className={row.previousBalance < 0 ? 'text-success-text' : ''}>
                            {formatCurrencyINR(row.previousBalance)}
                          </span>
                          <button
                            type="button"
                            title="Edit Previous Month Balance"
                            aria-label={`Edit previous balance for ${row.employeeName}`}
                            onClick={() => openPreviousModal(row)}
                            className="inline-flex items-center justify-center p-1 rounded text-light-primary hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              edit
                            </span>
                          </button>
                        </div>
                        {row.carryForwardApplied && row.previousBalance !== 0 && (
                          <span className="block text-[10px] text-light-on-surface-secondary">
                            Carried forward
                          </span>
                        )}
                      </td>
                      <td className="px-lg py-md">
                        <Badge
                          variant={
                            row.status === 'Paid'
                              ? 'success'
                              : row.status === 'Partial'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {row.status}
                        </Badge>
                      </td>
                    </tr>
                ))}
                {data.rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No salary records match your current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.rows.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="employees"
          />
        </Card>
      )}

      {/* Current Month Salary Edit Modal (Deduction / Add + Immutable Ledger) */}
      <Modal
        open={Boolean(currentModalRow)}
        onClose={() => setCurrentModalRow(null)}
        title={`Edit Current Month Salary — ${currentModalRow?.employeeName ?? ''}`}
        maxWidth="max-w-2xl"
      >
        {currentModalRow && (
          <div className="flex flex-col gap-lg">
            <div className="grid grid-cols-3 gap-sm">
              <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated">
                <span className="text-label-sm text-light-on-surface-secondary block">
                  Basic Salary
                </span>
                <span className="font-headline font-semibold tabular-nums text-body-lg">
                  {formatCurrencyINR(currentModalRow.baseSalary)}
                </span>
              </div>
              <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated">
                <span className="text-label-sm text-light-on-surface-secondary block">
                  Already Paid Amount
                </span>
                <span className="font-headline font-semibold tabular-nums text-body-lg text-success-text">
                  {formatCurrencyINR(currentModalRow.paidAmount)}
                </span>
              </div>
              <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated">
                <span className="text-label-sm text-light-on-surface-secondary block">
                  Unpaid Amount
                </span>
                <span className="font-headline font-semibold tabular-nums text-body-lg text-danger-text">
                  {formatCurrencyINR(currentModalRow.currentMonthBalance)}
                </span>
              </div>
            </div>

            <form className="flex flex-col gap-md" onSubmit={handleCurrentSubmit} noValidate>
              <div className="grid grid-cols-2 gap-sm">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentAction('ADD');
                    setCurrentAmountInput('');
                    currentAdjustMutation.reset();
                  }}
                  className={`py-sm px-md rounded-md font-label text-label-md border transition-colors ${
                    currentAction === 'ADD'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'border-light-border dark:border-dark-border hover:bg-light-elevated'
                  }`}
                >
                  Add Payment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentAction('DEDUCTION');
                    setCurrentAmountInput('');
                    currentAdjustMutation.reset();
                  }}
                  className={`py-sm px-md rounded-md font-label text-label-md border transition-colors ${
                    currentAction === 'DEDUCTION'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'border-light-border dark:border-dark-border hover:bg-light-elevated'
                  }`}
                >
                  Deduction
                </button>
              </div>

              <InputField
                label={
                  currentAction === 'DEDUCTION'
                    ? 'Deduction Amount (INR)'
                    : 'Additional Payment Amount (INR)'
                }
                name="amount"
                type="number"
                step="0.01"
                value={currentAmountInput}
                onChange={(e) => {
                  setCurrentAmountInput(e.target.value);
                  if (currentFieldErrors.amount) setCurrentFieldErrors({});
                }}
                error={currentFieldErrors.amount}
                hint={
                  currentAction === 'DEDUCTION'
                    ? `Subtract up to ${formatCurrencyINR(currentModalRow.paidAmount)} from already paid amount.`
                    : `Maximum additional payment allowed: ${formatCurrencyINR(currentModalRow.currentMonthBalance)}.`
                }
                required
              />

              <InputField
                label="Transaction Note (Optional)"
                value={currentNote}
                onChange={(e) => setCurrentNote(e.target.value)}
                placeholder="Reason or payment reference"
              />

              {currentAmountInput !== '' && (
                <div className="p-md rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex justify-between text-body-sm">
                  <span>
                    New Paid Amount:{' '}
                    <strong className="tabular-nums">{formatCurrencyINR(curPreviewPaid)}</strong>
                  </span>
                  <span>
                    New Unpaid Amount:{' '}
                    <strong className="tabular-nums">{formatCurrencyINR(curPreviewUnpaid)}</strong>
                  </span>
                </div>
              )}

              {currentAdjustMutation.error && (
                <ErrorBanner message={currentAdjustMutation.error.message} />
              )}

              <div className="flex justify-end gap-sm">
                <Button variant="secondary" onClick={() => setCurrentModalRow(null)}>
                  Close
                </Button>
                <Button type="submit" loading={currentAdjustMutation.isPending}>
                  {currentAction === 'DEDUCTION' ? 'Apply Deduction' : 'Record Payment'}
                </Button>
              </div>
            </form>

            {/* Current Month Transaction History */}
            <div className="pt-md border-t border-light-border flex flex-col gap-sm">
              <h3 className="font-headline text-headline-sm">Salary Transaction History</h3>
              <div className="border border-light-border rounded overflow-x-auto max-h-56">
                <SerialNumberTable className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-md py-xs">Date</th>
                      <th className="px-md py-xs">Action</th>
                      <th className="px-md py-xs text-right">Previous</th>
                      <th className="px-md py-xs text-right">Changed</th>
                      <th className="px-md py-xs text-right">Updated</th>
                      <th className="px-md py-xs">Updated By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginateItems(currentHistoryQuery.data?.items ?? [], curHistPage).items.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-md py-xs tabular-nums">{formatDate(tx.recordedAt)}</td>
                        <td className="px-md py-xs">
                          <Badge variant={tx.actionType === 'DEDUCTION' ? 'warning' : 'success'}>
                            {tx.actionType}
                          </Badge>
                        </td>
                        <td className="px-md py-xs text-right tabular-nums">
                          {formatCurrencyINR(tx.previousAmount)}
                        </td>
                        <td className="px-md py-xs text-right tabular-nums">
                          {formatCurrencyINR(tx.amount)}
                        </td>
                        <td className="px-md py-xs text-right tabular-nums font-medium">
                          {formatCurrencyINR(tx.updatedAmount)}
                        </td>
                        <td className="px-md py-xs">{tx.updatedByName ?? tx.updatedByEmail}</td>
                      </tr>
                    ))}
                    {(currentHistoryQuery.data?.items ?? []).length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-md py-md text-center text-light-on-surface-secondary"
                        >
                          No current-month transactions recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
                <PaginationBar
                  page={curHistPage}
                  totalRecords={(currentHistoryQuery.data?.items ?? []).length}
                  onPageChange={setCurHistPage}
                  itemLabel="transactions"
                />
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Previous Month Balance Edit Modal (Separate Ledger) */}
      <Modal
        open={Boolean(prevModalRow)}
        onClose={() => setPrevModalRow(null)}
        title={`Edit Previous Month Balance — ${prevModalRow?.employeeName ?? ''}`}
        maxWidth="max-w-2xl"
      >
        {prevModalRow && (
          <div className="flex flex-col gap-lg">
            <div className="grid grid-cols-3 gap-sm">
              <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated">
                <span className="text-label-sm text-light-on-surface-secondary block">
                  Previous Month Balance
                </span>
                <span className="font-headline font-semibold tabular-nums text-body-lg">
                  {formatCurrencyINR(prevOpening)}
                </span>
              </div>
              <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated">
                <span className="text-label-sm text-light-on-surface-secondary block">
                  Already Adjusted / Paid
                </span>
                <span className="font-headline font-semibold tabular-nums text-body-lg text-success-text">
                  {formatCurrencyINR(prevAdjusted)}
                </span>
              </div>
              <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated">
                <span className="text-label-sm text-light-on-surface-secondary block">
                  Remaining Previous Balance
                </span>
                <span className="font-headline font-semibold tabular-nums text-body-lg text-danger-text">
                  {formatCurrencyINR(prevModalRow.previousBalance)}
                </span>
              </div>
            </div>

            <form className="flex flex-col gap-md" onSubmit={handlePrevSubmit} noValidate>
              <div className="grid grid-cols-2 gap-sm">
                <button
                  type="button"
                  onClick={() => {
                    setPrevAction('ADD');
                    setPrevAmountInput('');
                    setPrevFieldErrors({});
                    prevAdjustMutation.reset();
                  }}
                  className={`py-sm px-md rounded-md font-label text-label-md border transition-colors ${
                    prevAction === 'ADD'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'border-light-border dark:border-dark-border hover:bg-light-elevated'
                  }`}
                >
                  Add Adjustment / Payment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrevAction('DEDUCTION');
                    setPrevAmountInput('');
                    setPrevFieldErrors({});
                    prevAdjustMutation.reset();
                  }}
                  className={`py-sm px-md rounded-md font-label text-label-md border transition-colors ${
                    prevAction === 'DEDUCTION'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'border-light-border dark:border-dark-border hover:bg-light-elevated'
                  }`}
                >
                  Deduction (Revise Adjusted)
                </button>
              </div>

              <InputField
                label={
                  prevAction === 'DEDUCTION'
                    ? 'Revised Adjusted / Paid Amount (INR)'
                    : 'Additional Adjustment / Payment Amount (INR)'
                }
                name="amount"
                type="number"
                step="0.01"
                value={prevAmountInput}
                onChange={(e) => {
                  setPrevAmountInput(e.target.value);
                  if (prevFieldErrors.amount) setPrevFieldErrors({});
                }}
                error={prevFieldErrors.amount}
                hint={
                  prevAction === 'DEDUCTION'
                    ? `Enter total adjusted/paid amount between 0 and ${formatCurrencyINR(prevOpening)}.`
                    : `Maximum additional adjustment: ${formatCurrencyINR(prevModalRow.previousBalance)}.`
                }
                required
              />

              <InputField
                label="Adjustment Note (Optional)"
                value={prevNote}
                onChange={(e) => setPrevNote(e.target.value)}
                placeholder="Reason or adjustment reference"
              />

              {prevAmountInput !== '' && (
                <div className="p-md rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex justify-between text-body-sm">
                  <span>
                    Updated Adjusted:{' '}
                    <strong className="tabular-nums">
                      {formatCurrencyINR(prevPreviewAdjusted)}
                    </strong>
                  </span>
                  <span>
                    Updated Remaining Balance:{' '}
                    <strong className="tabular-nums">
                      {formatCurrencyINR(prevPreviewRemaining)}
                    </strong>
                  </span>
                </div>
              )}

              {prevAdjustMutation.error && (
                <ErrorBanner message={prevAdjustMutation.error.message} />
              )}

              <div className="flex justify-end gap-sm">
                <Button variant="secondary" onClick={() => setPrevModalRow(null)}>
                  Close
                </Button>
                <Button type="submit" loading={prevAdjustMutation.isPending}>
                  Save Balance Adjustment
                </Button>
              </div>
            </form>

            {/* Separate Previous Month Balance Transaction Ledger */}
            <div className="pt-md border-t border-light-border flex flex-col gap-sm">
              <h3 className="font-headline text-headline-sm">
                Previous Balance Transaction History
              </h3>
              <div className="border border-light-border rounded overflow-x-auto max-h-56">
                <SerialNumberTable className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-md py-xs">Date</th>
                      <th className="px-md py-xs">Action</th>
                      <th className="px-md py-xs text-right">Prev Balance</th>
                      <th className="px-md py-xs text-right">Adjustment</th>
                      <th className="px-md py-xs text-right">Updated Balance</th>
                      <th className="px-md py-xs">Updated By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginateItems(prevHistoryQuery.data?.items ?? [], prevHistPage).items.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-md py-xs tabular-nums">{formatDate(tx.recordedAt)}</td>
                        <td className="px-md py-xs">
                          <Badge variant={tx.actionType === 'DEDUCTION' ? 'warning' : 'success'}>
                            {tx.actionType}
                          </Badge>
                        </td>
                        <td className="px-md py-xs text-right tabular-nums">
                          {formatCurrencyINR(tx.previousBalance)}
                        </td>
                        <td className="px-md py-xs text-right tabular-nums">
                          {formatCurrencyINR(tx.adjustmentAmount)}
                        </td>
                        <td className="px-md py-xs text-right tabular-nums font-medium">
                          {formatCurrencyINR(tx.updatedBalance)}
                        </td>
                        <td className="px-md py-xs">{tx.updatedByName ?? tx.updatedByEmail}</td>
                      </tr>
                    ))}
                    {(prevHistoryQuery.data?.items ?? []).length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-md py-md text-center text-light-on-surface-secondary"
                        >
                          No previous-balance adjustments recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </SerialNumberTable>
                <PaginationBar
                  page={prevHistPage}
                  totalRecords={(prevHistoryQuery.data?.items ?? []).length}
                  onPageChange={setPrevHistPage}
                  itemLabel="adjustments"
                />
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
