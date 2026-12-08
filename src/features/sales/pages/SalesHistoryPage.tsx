import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { useAvailableYears } from '../../../lib/use-available-years';
import { formatCurrencyINR, formatDate } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge, getShopStatusBadgeVariant } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, SelectField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import { SALES_HISTORY_OUTCOME_STATUSES, type ShopItem } from '../../../types/sales';
import { useAuthStore } from '../../../stores/auth.store';
import { todayIso } from '../../../lib/formatters';

export function SalesHistoryPage() {
  const qc = useQueryClient();
  const role = useAuthStore((state) => state.user?.role);
  const canAddPayment = role === 'ADMIN' || role === 'SALES_MANAGER';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [archivedDate, setArchivedDate] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [reopenTarget, setReopenTarget] = useState<ShopItem | null>(null);
  const [extraAmount, setExtraAmount] = useState('');
  const [extraDescription, setExtraDescription] = useState('');
  const [reopenError, setReopenError] = useState<string | null>(null);
  const [viewTarget, setViewTarget] = useState<ShopItem | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<ShopItem | null>(null);
  const [paymentForm, setPaymentForm] = useState({ transactionDate: todayIso(), amount: '', paymentMode: 'Bank Transfer', description: '' });
  const paymentLock = useRef(false);
  const [page, setPage] = useState(1);
  const availableYears = useAvailableYears('salesHistory');

  const shopDetailsQuery = useQuery({
    queryKey: ['sales', 'shop-details', viewTarget?.id],
    enabled: Boolean(viewTarget?.id),
    queryFn: () => apiRequest<{ shop: ShopItem; projects: Array<{ id: string; name: string; description: string; status: string; startDate: string | null; estimatedEndDate: string | null; projectAmount: number; extraProjectAmount: number; paidAmount: number }> }>(`/sales/shops/${viewTarget!.id}`),
  });
  const shopTransactionsQuery = useQuery({
    queryKey: ['sales', 'shop-transactions', viewTarget?.id],
    enabled: Boolean(viewTarget?.id),
    queryFn: () => apiRequest<Array<{ id: string; transactionDate: string; amount: number; paymentMode: string; description: string; recordedBy: string }>>(`/sales/shops/${viewTarget!.id}/transactions`),
  });

  const paymentMutation = useMutation({
    mutationFn: () => {
      if (!paymentTarget) throw new Error('Select a historical shop first');
      if (paymentLock.current) throw new Error('Payment submission is already in progress');
      paymentLock.current = true;
      return apiRequest(`/sales/shops/${paymentTarget.id}/transactions`, {
        method: 'POST',
        body: JSON.stringify({ ...paymentForm, amount: Number(paymentForm.amount) }),
      });
    },
    onSuccess: async () => {
      setPaymentTarget(null);
      setPaymentForm({ transactionDate: todayIso(), amount: '', paymentMode: 'Bank Transfer', description: '' });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['sales', 'history'] }),
        qc.invalidateQueries({ queryKey: ['sales', 'shops'] }),
        qc.invalidateQueries({ queryKey: ['sales', 'shop-transactions'] }),
        qc.invalidateQueries({ queryKey: ['projects'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onSettled: () => { paymentLock.current = false; },
  });

  useEffect(() => {
    setPage(1);
  }, [search, status, archivedDate, year]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['sales', 'history', search, status, archivedDate, year, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (status !== 'ALL') qs.set('status', status);
      if (archivedDate) qs.set('archivedDate', archivedDate);
      if (year !== 'ALL') qs.set('year', year);
      return apiRequest<{
        items: ShopItem[];
        page?: number;
        pageSize?: number;
        totalRecords?: number;
        totalPages?: number;
      }>(`/sales/history?${qs.toString()}`);
    },
  });

  const reopenMutation = useMutation({
    mutationFn: () => {
      if (!reopenTarget) throw new Error('No shop selected');
      const amount = extraAmount.trim() === '' ? undefined : Number(extraAmount);
      return apiRequest(`/sales/shops/${reopenTarget.id}/reopen`, {
        method: 'POST',
        body: JSON.stringify({
          ...(amount !== undefined ? { extraProjectAmount: amount } : {}),
          ...(extraDescription.trim() ? { extraProjectDescription: extraDescription.trim() } : {}),
        }),
      });
    },
    onSuccess: () => {
      setReopenTarget(null);
      setExtraAmount('');
      setExtraDescription('');
      setReopenError(null);
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const handleReopen = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = extraAmount.trim() === '' ? undefined : Number(extraAmount);
    if (amount !== undefined && (!Number.isFinite(amount) || amount < 0 || amount > 9999999999.99)) {
      setReopenError('Extra Project Amount must be a valid non-negative amount');
      return;
    }
    setReopenError(null);
    reopenMutation.mutate();
  };

  return (
    <AppShell breadcrumbs={['Sales Management', 'Sales History']}>
      <div className="flex flex-col gap-xs">
        <h1 className="font-headline text-headline-lg">Sales History</h1>
        <p className="font-body text-body-md text-light-on-surface-secondary">
            Permanent archive of completed, lost, and cancelled shop profiles. Records are never deleted and can
          be reopened.
        </p>
      </div>

      <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
        <input
          type="search"
          placeholder="Search historical shops or remarks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-80 rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated px-md py-sm text-body-md"
        />
        <div className="flex flex-wrap items-center gap-sm">
          <input
            type="date"
            value={archivedDate}
            onChange={(e) => setArchivedDate(e.target.value)}
            className="rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-md py-sm text-body-md"
          />
          <div className="w-40">
            <ResponsiveSelect
              ariaLabel="Filter history year"
              value={year}
              onChange={setYear}
              options={[
                { value: 'ALL', label: 'All Years' },
                ...availableYears.map((recordYear) => ({ value: String(recordYear), label: String(recordYear) })),
              ]}
            />
          </div>
          <div className="w-40">
            <ResponsiveSelect
              ariaLabel="Filter historical outcome"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'ALL', label: 'All Outcomes' },
                ...SALES_HISTORY_OUTCOME_STATUSES.map((st) => ({ value: st, label: st })),
              ]}
            />
          </div>
        </div>
      </Card>

      {isLoading && <LoadingSkeleton rows={4} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {data && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <SerialNumberTable className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Shop Name</th>
                  <th className="px-lg py-md text-label-md">Sales Person</th>
                  <th className="px-lg py-md text-label-md">Contact Number</th>
                  <th className="px-lg py-md text-label-md">Spoken To</th>
                  <th className="px-lg py-md text-label-md">Follow-up Date</th>
                  <th className="px-lg py-md text-label-md text-right">Estimated Amount</th>
                  <th className="px-lg py-md text-label-md text-right">Paid Amount</th>
                  <th className="px-lg py-md text-label-md text-right">Balance Amount</th>
                  <th className="px-lg py-md text-label-md">Project Status</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {data.items.map((shop) => (
                  <tr key={shop.id}>
                    <td className="px-lg py-md font-medium">{shop.shopName}</td>
                    <td className="px-lg py-md whitespace-nowrap">{shop.salesPersonLabel || shop.salesPersonName || '—'}</td>
                    <td className="px-lg py-md">
                      {shop.contactNumber || '—'}
                    </td>
                    <td className="px-lg py-md text-body-sm text-light-on-surface-secondary">
                      {shop.spokenTo || '—'}
                    </td>
                    <td className="px-lg py-md tabular-nums text-light-on-surface-secondary">
                      {shop.followUpDate ? formatDate(shop.followUpDate) : '—'}
                    </td>
                    <td className="px-lg py-md text-right whitespace-nowrap tabular-nums">{formatCurrencyINR(shop.projectTotalAmount ?? 0)}</td>
                    <td className="px-lg py-md text-right whitespace-nowrap tabular-nums">{formatCurrencyINR(shop.projectPaidAmount ?? 0)}</td>
                    <td className="px-lg py-md text-right whitespace-nowrap tabular-nums">{formatCurrencyINR(shop.projectUnpaidAmount ?? 0)}</td>
                    <td className="px-lg py-md whitespace-nowrap"><Badge variant={getShopStatusBadgeVariant(shop.projectStatus ?? shop.status)}>{shop.projectStatus ?? shop.status}</Badge></td>
                    <td className="px-lg py-md text-right">
                      <div className="inline-flex items-center justify-end gap-sm">
                      <button
                        type="button"
                        aria-label={`View ${shop.shopName}`}
                        title="View shop and project"
                        onClick={() => setViewTarget(shop)}
                        className="text-sales-text hover:underline font-label text-label-md"
                      >
                        View
                      </button>
                      {canAddPayment && <button
                        type="button"
                        aria-label={`Add payment for ${shop.shopName}`}
                        onClick={() => {
                          setPaymentTarget(shop);
                          setPaymentForm({ transactionDate: todayIso(), amount: '', paymentMode: 'Bank Transfer', description: '' });
                          paymentMutation.reset();
                        }}
                        className="text-sales-text hover:underline font-label text-label-md"
                      >Add Payment</button>}
                      <button
                        type="button"
                        onClick={() => {
                          setReopenTarget(shop);
                          setExtraAmount('');
                          setExtraDescription('');
                          setReopenError(null);
                          reopenMutation.reset();
                        }}
                        className="text-sales-text hover:underline font-label text-label-md"
                      >
                        Reopen
                      </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No historical shops match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
          </div>
          <PaginationBar
            page={data.page ?? page}
            pageSize={data.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data.totalRecords ?? data.items.length}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="archived shops"
          />
        </Card>
      )}

      <Modal
        open={Boolean(reopenTarget)}
        onClose={() => setReopenTarget(null)}
        title="Reopen Shop Profile"
        maxWidth="max-w-lg"
        footer={null}
      >
        {reopenTarget && (
          <form className="flex flex-col gap-md" onSubmit={handleReopen} noValidate>
            <p className="text-body-sm text-light-on-surface-secondary">
              Reopen <strong>{reopenTarget.shopName}</strong>. Additional estimate and work details are optional.
            </p>
            <InputField
              label="Extra Project Amount (INR) (Optional)"
              name="extraProjectAmount"
              type="number"
              min="0"
              max="9999999999.99"
              step="0.01"
              value={extraAmount}
              error={reopenError ?? undefined}
              onChange={(event) => setExtraAmount(event.target.value)}
            />
            <TextareaField
              label="Extra Project Description (Optional)"
              rows={4}
              maxLength={2000}
              value={extraDescription}
              onChange={(event) => setExtraDescription(event.target.value)}
            />
            {reopenMutation.error && <ErrorBanner message={reopenMutation.error.message} />}
            <div className="flex justify-end gap-sm">
              <Button variant="secondary" onClick={() => setReopenTarget(null)}>Cancel</Button>
              <Button variant="sales" type="submit" loading={reopenMutation.isPending}>Reopen</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(viewTarget)} onClose={() => setViewTarget(null)} title={viewTarget?.shopName ?? 'View Shop'} maxWidth="max-w-5xl" footer={<Button variant="secondary" onClick={() => setViewTarget(null)}>Close</Button>}>
        {viewTarget && (() => {
          const shop = shopDetailsQuery.data?.shop ?? viewTarget;
          const projects = shopDetailsQuery.data?.projects ?? [];
          const extraAmount = projects.length
            ? projects.reduce((sum, project) => sum + project.extraProjectAmount, 0)
            : Number(shop.extraProjectAmount ?? 0);
          return <div className="flex flex-col gap-lg max-h-[75vh] overflow-y-auto pr-sm">
            {shopDetailsQuery.isLoading && <LoadingSkeleton rows={4} />}
            {shopDetailsQuery.error && <ErrorBanner message={shopDetailsQuery.error.message} onRetry={() => void shopDetailsQuery.refetch()} />}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
              <Detail label="Shop Name" value={shop.shopName} />
              <Detail label="Contact Number" value={shop.contactNumber} />
              <Detail label="Sales Person" value={shop.salesPersonLabel || shop.salesPersonName || '—'} />
              <Detail label="Spoken To" value={shop.spokenTo || '—'} />
              <Detail label="Follow-up Date" value={shop.followUpDate ? formatDate(shop.followUpDate) : '—'} />
              <Detail label="Project Status" value={shop.projectStatus ?? shop.status} />
              <Detail label="Shop Address" value={shop.address || '—'} />
              <Detail label="Last Enquired Date" value={shop.lastEnquiredDate ? formatDate(shop.lastEnquiredDate) : '—'} />
              <Detail label="Initial Project Amount" value={formatCurrencyINR(Math.max(0, (shop.projectTotalAmount ?? 0) - extraAmount))} />
              <Detail label="Extra Project Amount" value={formatCurrencyINR(extraAmount)} />
              <Detail label="Total Estimated Amount" value={formatCurrencyINR(shop.projectTotalAmount ?? 0)} />
              <Detail label="Paid Amount" value={formatCurrencyINR(shop.projectPaidAmount ?? 0)} />
              <Detail label="Balance Amount" value={formatCurrencyINR(shop.projectUnpaidAmount ?? 0)} />
            </section>
            {shop.clientRemark && <Detail label="Client Remark" value={shop.clientRemark} />}
            {projects.map((project) => <section key={project.id} className="rounded border border-light-border p-md flex flex-col gap-sm">
              <h3 className="font-headline text-headline-sm">{project.name}</h3>
              <Detail label="Project Details" value={project.description || '—'} />
              <div className="flex flex-wrap gap-lg text-body-sm">
                <span>Project Status: {project.status}</span>
                <span>Base Estimated Amount: {formatCurrencyINR(project.projectAmount)}</span>
                <span>Extra Estimated Amount: {formatCurrencyINR(project.extraProjectAmount)}</span>
                <span>Start Date: {project.startDate ? formatDate(project.startDate) : '—'}</span>
                <span>Estimated End Date: {project.estimatedEndDate ? formatDate(project.estimatedEndDate) : '—'}</span>
              </div>
            </section>)}
            <section className="flex flex-col gap-sm border-t border-light-border pt-md">
              <h3 className="font-headline text-headline-sm">Transactions</h3>
              {shopTransactionsQuery.isLoading && <p className="text-body-sm">Loading payments…</p>}
              {shopTransactionsQuery.error && <ErrorBanner message={shopTransactionsQuery.error.message} onRetry={() => void shopTransactionsQuery.refetch()} />}
              {!shopTransactionsQuery.isLoading && !shopTransactionsQuery.error && <div className="overflow-x-auto rounded border border-light-border"><SerialNumberTable className="w-full min-w-[720px] text-left border-collapse ls-table">
                <thead><tr><th className="px-md py-sm">Payment Date</th><th className="px-md py-sm text-right">Amount (INR)</th><th className="px-md py-sm">Payment Mode</th><th className="px-md py-sm">Description / Remarks</th><th className="px-md py-sm">Recorded By</th></tr></thead>
                <tbody>{(shopTransactionsQuery.data ?? []).map((transaction) => <tr key={transaction.id}><td className="px-md py-sm">{formatDate(transaction.transactionDate)}</td><td className="px-md py-sm text-right">{formatCurrencyINR(transaction.amount)}</td><td className="px-md py-sm">{transaction.paymentMode || '—'}</td><td className="px-md py-sm">{transaction.description || '—'}</td><td className="px-md py-sm">{transaction.recordedBy || '—'}</td></tr>)}{(shopTransactionsQuery.data ?? []).length === 0 && <tr><td colSpan={5} className="px-md py-lg text-center">No payments recorded.</td></tr>}</tbody>
              </SerialNumberTable></div>}
            </section>
          </div>;
        })()}
      </Modal>

      <Modal open={Boolean(paymentTarget)} onClose={() => { if (!paymentMutation.isPending) setPaymentTarget(null); }} title={`Add Payment${paymentTarget ? ` — ${paymentTarget.shopName}` : ''}`} maxWidth="max-w-md">
        <form className="flex flex-col gap-md" onSubmit={(event) => {
          event.preventDefault();
          const amount = Number(paymentForm.amount);
          if (!paymentForm.transactionDate || !Number.isFinite(amount) || amount <= 0) return;
          if (!paymentLock.current) paymentMutation.mutate();
        }}>
          <InputField label="Payment Date" type="date" value={paymentForm.transactionDate} onChange={(event) => setPaymentForm({ ...paymentForm, transactionDate: event.target.value })} required />
          <InputField label="Amount (INR)" type="number" min="0.01" step="0.01" value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} required />
          <SelectField label="Payment Mode" value={paymentForm.paymentMode} onChange={(event) => setPaymentForm({ ...paymentForm, paymentMode: event.target.value })}><option>Bank Transfer</option><option>UPI</option><option>Cash</option></SelectField>
          <TextareaField label="Description / Remarks (Optional)" value={paymentForm.description} onChange={(event) => setPaymentForm({ ...paymentForm, description: event.target.value })} />
          {paymentMutation.error && <ErrorBanner message={paymentMutation.error.message} />}
          <div className="flex justify-end gap-sm"><Button type="button" variant="secondary" disabled={paymentMutation.isPending} onClick={() => setPaymentTarget(null)}>Cancel</Button><Button type="submit" variant="sales" loading={paymentMutation.isPending} disabled={paymentMutation.isPending}>Save Payment</Button></div>
        </form>
      </Modal>
    </AppShell>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><span className="text-label-sm text-light-on-surface-secondary block">{label}</span><span className="text-body-md break-words">{value}</span></div>;
}
