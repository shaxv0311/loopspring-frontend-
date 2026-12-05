import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDownloadBinary, apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR, formatDate, todayIso } from '../../../lib/formatters';
import { saveBinaryFile } from '../../../lib/platform/files';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, SelectField, TextareaField } from '../../../components/ui/Input';
import { LoopSpringLogo } from '../../../components/ui/LoopSpringLogo';
import { Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '../../../components/feedback/StatusStates';
import { extractApiFieldErrors, type FieldErrors } from '../../../lib/validation';
import type { QuotationItem, QuotationLineItem, ShopItem } from '../../../types/sales';

function computeValidUntil(issuedDate: string, validityDays = 15): string {
  const normalized = issuedDate.includes('T') ? issuedDate.slice(0, 10) : issuedDate;
  const parts = normalized.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return issuedDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + validityDays));
  return d.toISOString().slice(0, 10);
}

function getQuotationValidityStatus(issuedDate: string, validityDays = 15): 'Valid' | 'Expired' {
  return computeValidUntil(issuedDate, validityDays) >= todayIso() ? 'Valid' : 'Expired';
}

function QuotationA4Document({
  quotationNumber,
  issuedDate,
  validityDays,
  clientName,
  clientContact,
  projectDescription,
  workingDays,
  amount,
  items,
}: {
  quotationNumber: string;
  issuedDate: string;
  validityDays: number;
  clientName: string;
  clientContact: string;
  projectDescription: string;
  workingDays: number;
  amount: number;
  items: QuotationLineItem[];
}) {
  return (
    <article className="bg-light-card text-light-on-surface border border-light-border rounded shadow-sm p-xl sm:p-2xl flex flex-col gap-xl max-w-2xl mx-auto">
      <header className="flex flex-wrap items-start justify-between gap-md pb-lg border-b-2 border-light-sidebar">
        <div className="flex items-center gap-md">
          <div className="w-10 h-10 rounded bg-light-sidebar text-light-on-sidebar flex items-center justify-center shrink-0">
            <LoopSpringLogo className="w-6 h-6" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-headline-sm text-light-on-surface">
              LoopSpring Technologies &amp; Consultancy PVT LTD
            </span>
            <span className="text-body-sm text-light-on-surface-secondary">
              Enterprise Software &amp; Business Solutions
            </span>
          </div>
        </div>
        <div className="text-right">
          <span className="font-headline text-headline-md text-light-primary block">QUOTATION</span>
          <span className="font-mono text-mono-sm text-light-on-surface-secondary tabular-nums block">
            {quotationNumber === 'NEW' ? '#DRAFT' : `#${quotationNumber}`} • {formatDate(issuedDate)}
          </span>
          <span className="text-body-sm text-light-on-surface-secondary">
            Valid Until: {formatDate(computeValidUntil(issuedDate, validityDays))}
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-xs">
        <span className="font-label text-label-sm text-light-on-surface-secondary uppercase tracking-wider">
          Prepared For
        </span>
        <span className="font-headline text-headline-md text-light-on-surface">
          {clientName || 'Client / Company Name'}
        </span>
        <span className="text-body-md text-light-on-surface-secondary">
          {clientContact || 'Contact details'}
        </span>
      </div>

      <div className="border border-light-border rounded overflow-hidden">
        <table className="w-full text-left border-collapse ls-table">
          <thead className="bg-light-elevated border-b border-light-border">
            <tr>
              <th className="px-lg py-md text-label-md text-light-on-surface">
                Project Description
              </th>
              <th className="px-lg py-md text-label-md text-light-on-surface text-right">
                Timeline
              </th>
              <th className="px-lg py-md text-label-md text-light-on-surface text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-lg py-lg text-light-on-surface align-top">
                {projectDescription || 'Project scope description...'}
              </td>
              <td className="px-lg py-lg text-light-on-surface text-right align-top tabular-nums whitespace-nowrap">
                {workingDays || 0} Working Days
              </td>
              <td className="px-lg py-lg font-headline font-semibold text-light-on-surface text-right align-top tabular-nums whitespace-nowrap">
                {formatCurrencyINR(amount)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {items.length > 0 && (
        <div className="border border-light-border rounded overflow-hidden">
          <table className="w-full text-left border-collapse ls-table">
            <thead className="bg-light-elevated border-b border-light-border">
              <tr>
                <th className="px-md py-sm">Item Description</th>
                <th className="px-md py-sm text-right">Qty</th>
                <th className="px-md py-sm text-right">Unit Price</th>
                <th className="px-md py-sm text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-border">
              {items.map((it, i) => (
                <tr key={i}>
                  <td className="px-md py-sm">{it.description || '—'}</td>
                  <td className="px-md py-sm text-right tabular-nums">{it.quantity}</td>
                  <td className="px-md py-sm text-right tabular-nums">
                    {formatCurrencyINR(it.unitPrice)}
                  </td>
                  <td className="px-md py-sm text-right tabular-nums font-medium">
                    {formatCurrencyINR(Number(it.quantity) * Number(it.unitPrice))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer className="pt-lg border-t border-light-border flex flex-wrap items-end justify-between gap-md text-body-sm text-light-on-surface-secondary">
        <div className="flex flex-col gap-xs max-w-sm">
          <span className="font-label text-label-md text-light-on-surface">
            Validity &amp; Terms
          </span>
          <span>
            Quotation valid for {validityDays} days from issue date (No GST applicable). Delivery
            timeline begins upon formal project confirmation.
          </span>
        </div>
        <div className="text-right">
          <span className="font-label text-label-md text-light-on-surface block">
            Authorized Signatory
          </span>
          <span>LoopSpring Technologies &amp; Consultancy PVT LTD</span>
        </div>
      </footer>
    </article>
  );
}

const PAGE_SIZE = DEFAULT_PAGE_SIZE;

export function QuotationsPage() {
  const qc = useQueryClient();
  const savedListSectionRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingQuotation, setViewingQuotation] = useState<QuotationItem | null>(null);
  const [activeNumber, setActiveNumber] = useState('NEW');
  const [issuedDate, setIssuedDate] = useState(todayIso());
  const [shopId, setShopId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [quotedAmount, setQuotedAmount] = useState('0');
  const [workingDays, setWorkingDays] = useState('15');
  const [lineItems, setLineItems] = useState<QuotationLineItem[]>([]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Valid' | 'Expired'>('ALL');
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ['sales', 'quotations'],
    queryFn: () => apiRequest<{ items: QuotationItem[] }>('/sales/quotations'),
  });

  const shopsQuery = useQuery({
    queryKey: ['sales', 'shops', 'for-quote'],
    queryFn: () => apiRequest<{ items: ShopItem[] }>('/sales/shops'),
    refetchInterval: false,
  });

  const effectiveAmount =
    lineItems.length > 0
      ? lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
      : Number(quotedAmount || 0);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const validItems = lineItems
        .filter((i) => i.description.trim().length > 0)
        .map((i) => ({
          description: i.description.trim(),
          quantity: Number(i.quantity || 1),
          unitPrice: Number(i.unitPrice || 0),
          total: Number((Number(i.quantity || 1) * Number(i.unitPrice || 0)).toFixed(2)),
        }));

      const payload = {
        shopId: shopId || null,
        clientName,
        clientContact,
        projectDescription,
        quotedAmount: effectiveAmount,
        workingDays: Number(workingDays || 1),
        issuedDate,
        items: validItems,
      };
      if (editingId) {
        return apiRequest<QuotationItem>(`/sales/quotations/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest<QuotationItem>('/sales/quotations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (saved) => {
      const wasUpdate = Boolean(editingId);
      setEditingId(saved.id);
      setActiveNumber(saved.quotationNumber);
      setSaveMessage(
        wasUpdate
          ? `Quotation #${saved.quotationNumber} updated cleanly.`
          : `Quotation #${saved.quotationNumber} created and saved.`
      );
      void qc.invalidateQueries({ queryKey: ['sales', 'quotations'] });
    },
  });

  const loadQuotationForEdit = (q: QuotationItem) => {
    setSaveMessage(null);
    setFieldErrors({});
    setEditingId(q.id);
    setActiveNumber(q.quotationNumber);
    setShopId(q.shopId ?? '');
    setClientName(q.clientName);
    setClientContact(q.clientContact);
    setProjectDescription(q.projectDescription);
    setQuotedAmount(String(Number(q.quotedAmount)));
    setWorkingDays(String(q.workingDays));
    setIssuedDate(q.issuedDate);
    setLineItems(Array.isArray(q.items) ? q.items : []);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
    document.querySelector('[data-testid="app-main-scroll"]')?.scrollTo?.({
      top: 0,
      behavior: 'smooth',
    });
  };

  const resetNew = () => {
    setSaveMessage(null);
    setFieldErrors({});
    setEditingId(null);
    setActiveNumber('NEW');
    setShopId('');
    setClientName('');
    setClientContact('');
    setProjectDescription('');
    setQuotedAmount('0');
    setWorkingDays('15');
    setIssuedDate(todayIso());
    setLineItems([]);
  };

  const filteredQuotations = useMemo(() => {
    const items = listQuery.data?.items ?? [];
    const q = listSearch.trim().toLowerCase();
    return items.filter((item) => {
      const status = getQuotationValidityStatus(item.issuedDate, item.validityDays);
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.quotationNumber.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        item.projectDescription.toLowerCase().includes(q)
      );
    });
  }, [listQuery.data?.items, listSearch, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredQuotations.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedQuotations = filteredQuotations.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const downloadPdfById = async (id: string, quotationNumber: string) => {
    setPdfLoading(true);
    try {
      const bytes = await apiDownloadBinary(`/sales/quotations/${id}/pdf`);
      await saveBinaryFile({
        bytes,
        defaultFilename: `${quotationNumber}.pdf`,
        mimeType: 'application/pdf',
        filterName: 'PDF Document',
        extensions: ['pdf'],
      });
    } finally {
      setPdfLoading(false);
    }
  };

  const validateQuotationForm = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (clientName.trim().length < 2) errs.clientName = 'Client / Company Name must be at least 2 characters';
    if (clientContact.trim().length < 2) errs.clientContact = 'Client Contact is required (min 2 characters)';
    if (projectDescription.trim().length < 5) {
      errs.projectDescription = 'Project Description must be at least 5 characters';
    }
    if (Number(workingDays) < 1 || !Number.isInteger(Number(workingDays))) {
      errs.workingDays = 'Working Days must be at least 1 day';
    }
    if (effectiveAmount < 0 || Number.isNaN(effectiveAmount)) {
      errs.quotedAmount = 'Quoted Amount must be 0 or greater';
    }
    return errs;
  };

  const handleSaveAndDownloadPdf = async () => {
    const errs = validateQuotationForm();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setPdfLoading(true);
    try {
      const target = await saveMutation.mutateAsync();
      const bytes = await apiDownloadBinary(`/sales/quotations/${target.id}/pdf`);
      await saveBinaryFile({
        bytes,
        defaultFilename: `${target.quotationNumber}.pdf`,
        mimeType: 'application/pdf',
        filterName: 'PDF Document',
        extensions: ['pdf'],
      });
    } catch (err) {
      const parsed = extractApiFieldErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) setFieldErrors(parsed.fieldErrors);
    } finally {
      setPdfLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateQuotationForm();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const addLineItem = () => {
    setLineItems((prev) => [...prev, { description: '', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const updateLineItem = (idx: number, patch: Partial<QuotationLineItem>) => {
    setLineItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const merged = { ...item, ...patch };
        merged.total = Number((Number(merged.quantity || 0) * Number(merged.unitPrice || 0)).toFixed(2));
        return merged;
      })
    );
  };

  const removeLineItem = (idx: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <AppShell breadcrumbs={['Sales Management', 'Quotation Maker']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-sales-light text-sales-text flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">request_quote</span>
          </div>
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg">Quotation Maker</h1>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Create, edit, persist, and export corporate A4 PDF quotations (15-day validity, no GST).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <Button
            variant="secondary"
            icon="list_alt"
            onClick={() =>
              savedListSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
            }
          >
            Saved Quotations ({listQuery.data?.items.length ?? 0})
          </Button>
          <Button variant="secondary" icon="add" onClick={resetNew}>
            New Quotation
          </Button>
          <Button
            variant="sales"
            icon="picture_as_pdf"
            loading={pdfLoading}
            onClick={() => void handleSaveAndDownloadPdf()}
          >
            Save &amp; Download PDF
          </Button>
        </div>
      </div>

      {saveMessage && (
        <div className="px-lg py-sm rounded-lg border bg-success-light/50 border-success text-success-text text-body-sm flex items-center justify-between">
          <span>{saveMessage}</span>
          <button type="button" onClick={() => setSaveMessage(null)} className="underline text-label-sm">
            Dismiss
          </button>
        </div>
      )}

      {/* Split Form + Live A4 Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <Card className="lg:col-span-5 p-xl flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md pb-sm border-b border-light-border">
            Quotation Details ({activeNumber === 'NEW' ? 'Draft' : `#${activeNumber}`})
          </h2>
          <form className="flex flex-col gap-md" onSubmit={handleSubmit} noValidate>
            <SelectField
              label="Link Shop Profile (Optional)"
              value={shopId}
              onChange={(e) => {
                const id = e.target.value;
                setShopId(id);
                const found = shopsQuery.data?.items.find((s) => s.id === id);
                if (found) {
                  setClientName(found.shopName);
                  setClientContact(`${found.spokenTo} • ${found.contactNumber}`);
                }
              }}
            >
              <option value="">Standalone / Unlinked Client</option>
              {(shopsQuery.data?.items ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shopName} — {s.projectName}
                </option>
              ))}
            </SelectField>
            <InputField
              label="Client / Company Name"
              name="clientName"
              value={clientName}
              error={fieldErrors.clientName}
              onChange={(e) => {
                setClientName(e.target.value);
                if (fieldErrors.clientName) setFieldErrors({ ...fieldErrors, clientName: '' });
              }}
              required
            />
            <InputField
              label="Client Contact Information"
              name="clientContact"
              value={clientContact}
              error={fieldErrors.clientContact}
              onChange={(e) => {
                setClientContact(e.target.value);
                if (fieldErrors.clientContact) setFieldErrors({ ...fieldErrors, clientContact: '' });
              }}
              required
            />
            <TextareaField
              label="Project Description"
              name="projectDescription"
              rows={3}
              value={projectDescription}
              error={fieldErrors.projectDescription}
              onChange={(e) => {
                setProjectDescription(e.target.value);
                if (fieldErrors.projectDescription) {
                  setFieldErrors({ ...fieldErrors, projectDescription: '' });
                }
              }}
              required
            />

            {/* Optional Line Items */}
            <div className="flex flex-col gap-sm pt-xs border-t border-light-border">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md">Line Items (Optional)</span>
                <button
                  type="button"
                  onClick={addLineItem}
                  className="text-sales-text hover:underline font-label text-label-sm flex items-center gap-xs"
                >
                  <span className="material-symbols-outlined text-[16px]">add_circle</span>
                  Add Item
                </button>
              </div>
              {lineItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-xs items-center">
                  <input
                    type="text"
                    placeholder="Item description"
                    value={item.description}
                    onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                    className="col-span-6 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-sm py-xs text-body-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value || 1) })}
                    className="col-span-2 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-xs py-xs text-body-sm tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Price"
                    value={item.unitPrice}
                    onChange={(e) => updateLineItem(idx, { unitPrice: Number(e.target.value || 0) })}
                    className="col-span-3 rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-xs py-xs text-body-sm tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Remove line item"
                    onClick={() => removeLineItem(idx)}
                    className="col-span-1 text-danger-text hover:opacity-80 flex justify-center"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-md">
              <InputField
                label="Quoted Amount (INR)"
                type="number"
                value={lineItems.length > 0 ? String(effectiveAmount) : quotedAmount}
                disabled={lineItems.length > 0}
                onChange={(e) => setQuotedAmount(e.target.value)}
                required
              />
              <InputField
                label="Working Days"
                type="number"
                value={workingDays}
                onChange={(e) => setWorkingDays(e.target.value)}
                required
              />
            </div>
            {saveMutation.error && <ErrorBanner message={saveMutation.error.message} />}
            <div className="flex flex-wrap items-center gap-sm">
              <Button type="submit" variant="sales" loading={saveMutation.isPending}>
                {editingId ? 'Update Saved Quotation' : 'Save Quotation'}
              </Button>
              {editingId && (
                <Button variant="secondary" onClick={resetNew}>
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>
        </Card>

        {/* Crisp White A4 Paper Live Preview */}
        <div className="lg:col-span-7 bg-light-elevated dark:bg-dark-elevated border border-light-border dark:border-dark-border rounded-lg p-lg sm:p-xl">
          <QuotationA4Document
            quotationNumber={activeNumber}
            issuedDate={issuedDate}
            validityDays={15}
            clientName={clientName}
            clientContact={clientContact}
            projectDescription={projectDescription}
            workingDays={Number(workingDays || 0)}
            amount={effectiveAmount}
            items={lineItems}
          />
        </div>
      </section>

      {/* Saved Quotations List (PostgreSQL) */}
      <div ref={savedListSectionRef}>
        <Card className="overflow-hidden">
          <div className="px-xl py-lg border-b border-light-border flex flex-wrap items-center justify-between gap-md">
            <div className="flex items-center gap-sm">
              <h2 className="font-headline text-headline-md">Saved Quotations</h2>
              <Badge variant="sales">{filteredQuotations.length} Records</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-sm w-full sm:w-auto">
              <div className="relative flex items-center w-full sm:w-64">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary absolute left-md pointer-events-none">
                  search
                </span>
                <input
                  type="search"
                  aria-label="Search saved quotations"
                  value={listSearch}
                  onChange={(e) => {
                    setListSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search #, client, or scope..."
                  className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated pl-2xl pr-md py-xs text-body-sm"
                />
              </div>
              <div className="w-40">
                <ResponsiveSelect
                  ariaLabel="Filter quotation status"
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v as 'ALL' | 'Valid' | 'Expired');
                    setPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'Valid', label: 'Valid' },
                    { value: 'Expired', label: 'Expired' },
                  ]}
                />
              </div>
            </div>
          </div>

          {listQuery.isLoading && (
            <div className="p-lg">
              <LoadingSkeleton rows={4} />
            </div>
          )}
          {listQuery.error && (
            <div className="p-lg">
              <ErrorBanner
                message={listQuery.error.message}
                onRetry={() => void listQuery.refetch()}
              />
            </div>
          )}

          {!listQuery.isLoading && !listQuery.error && filteredQuotations.length === 0 && (
            <div className="p-xl">
              <EmptyState
                icon="request_quote"
                title={
                  listSearch.trim() || statusFilter !== 'ALL'
                    ? 'No matching quotations found'
                    : 'No saved quotations yet'
                }
                description={
                  listSearch.trim() || statusFilter !== 'ALL'
                    ? 'Try clearing or adjusting your search query and status filter.'
                    : 'Create and save a quotation above to view, edit, and export PDFs here.'
                }
              />
            </div>
          )}

          {!listQuery.isLoading && !listQuery.error && filteredQuotations.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse ls-table">
                  <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                    <tr>
                      <th className="px-lg py-md text-label-md">Quotation #</th>
                      <th className="px-lg py-md text-label-md">Client / Company</th>
                      <th className="px-lg py-md text-label-md">Quotation Date</th>
                      <th className="px-lg py-md text-label-md">Valid Until</th>
                      <th className="px-lg py-md text-label-md text-right">Timeline</th>
                      <th className="px-lg py-md text-label-md text-right">Quoted Amount</th>
                      <th className="px-lg py-md text-label-md">Status</th>
                      <th className="px-lg py-md text-label-md text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-border">
                    {paginatedQuotations.map((q) => {
                      const validUntil = computeValidUntil(q.issuedDate, q.validityDays);
                      const validityStatus = getQuotationValidityStatus(q.issuedDate, q.validityDays);
                      return (
                        <tr key={q.id} className="hover:bg-light-elevated/60">
                          <td className="px-lg py-md font-mono font-medium">{q.quotationNumber}</td>
                          <td className="px-lg py-md font-medium">{q.clientName}</td>
                          <td className="px-lg py-md tabular-nums whitespace-nowrap">
                            {formatDate(q.issuedDate)}
                          </td>
                          <td className="px-lg py-md tabular-nums whitespace-nowrap">
                            {formatDate(validUntil)}
                          </td>
                          <td className="px-lg py-md text-right tabular-nums whitespace-nowrap">
                            {q.workingDays} Days
                          </td>
                          <td className="px-lg py-md text-right tabular-nums font-medium whitespace-nowrap">
                            {formatCurrencyINR(q.quotedAmount)}
                          </td>
                          <td className="px-lg py-md">
                            <Badge variant={validityStatus === 'Valid' ? 'success' : 'danger'}>
                              {validityStatus}
                            </Badge>
                          </td>
                          <td className="px-lg py-md text-right">
                            <div className="inline-flex items-center gap-md whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setViewingQuotation(q)}
                                className="text-light-primary hover:underline font-label text-label-sm"
                              >
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => loadQuotationForEdit(q)}
                                className="text-sales-text hover:underline font-label text-label-sm"
                              >
                                Edit
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                page={safePage}
                pageSize={PAGE_SIZE}
                totalRecords={filteredQuotations.length}
                totalPages={totalPages}
                onPageChange={setPage}
                itemLabel="quotations"
              />
            </>
          )}
        </Card>
      </div>

      {/* Complete Corporate A4 Quotation View Modal */}
      <Modal
        open={Boolean(viewingQuotation)}
        onClose={() => setViewingQuotation(null)}
        title={
          viewingQuotation
            ? `Quotation #${viewingQuotation.quotationNumber}`
            : 'Quotation Details'
        }
        maxWidth="max-w-3xl"
        footer={
          viewingQuotation && (
            <>
              <Button variant="secondary" onClick={() => setViewingQuotation(null)}>
                Close
              </Button>
              <Button
                variant="sales"
                icon="download"
                loading={pdfLoading}
                onClick={() =>
                  void downloadPdfById(viewingQuotation.id, viewingQuotation.quotationNumber)
                }
              >
                Download PDF
              </Button>
            </>
          )
        }
      >
        {viewingQuotation && (
          <QuotationA4Document
            quotationNumber={viewingQuotation.quotationNumber}
            issuedDate={viewingQuotation.issuedDate}
            validityDays={viewingQuotation.validityDays}
            clientName={viewingQuotation.clientName}
            clientContact={viewingQuotation.clientContact}
            projectDescription={viewingQuotation.projectDescription}
            workingDays={viewingQuotation.workingDays}
            amount={Number(viewingQuotation.quotedAmount)}
            items={Array.isArray(viewingQuotation.items) ? viewingQuotation.items : []}
          />
        )}
      </Modal>
    </AppShell>
  );
}
