import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { formatCurrencyINR, formatDate, todayIso } from '../../../lib/formatters';
import { AppShell } from '../../../components/layout/AppShell';
import { Badge, getShopStatusBadgeVariant } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { InputField, SelectField, TextareaField } from '../../../components/ui/Input';
import { Drawer, Modal } from '../../../components/ui/Modal';
import { DEFAULT_PAGE_SIZE, PaginationBar } from '../../../components/ui/PaginationBar';
import { ResponsiveSelect } from '../../../components/ui/ResponsiveSelect';
import { StatusDropdown } from '../../../components/ui/StatusDropdown';
import { ErrorBanner, LoadingSkeleton } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  isValidPhone,
  type FieldErrors,
} from '../../../lib/validation';
import {
  ACTIVE_SHOP_FILTER_STATUSES,
  SHOP_EDIT_STATUSES,
  type SalesPersonType,
  type ShopItem,
  type ShopStatus,
} from '../../../types/sales';

type ShopListResponse = {
  items: ShopItem[];
  statusCounts?: Record<string, number>;
  page?: number;
  pageSize?: number;
  totalRecords?: number;
  totalPages?: number;
};

export function ShopProfilesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [followUpFilter, setFollowUpFilter] = useState('');
  const [enquiredDate, setEnquiredDate] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, followUpFilter, enquiredDate]);
  const [drawerShop, setDrawerShop] = useState<ShopItem | null>(null);
  const [modalShop, setModalShop] = useState<Partial<ShopItem> | null>(null);
  const [shopFieldErrors, setShopFieldErrors] = useState<FieldErrors>({});
  const [updatingShopId, setUpdatingShopId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const queryKey = ['sales', 'shops', search, statusFilter, followUpFilter, enquiredDate, page] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (followUpFilter) qs.set('followUp', followUpFilter);
      if (enquiredDate) qs.set('lastEnquiredDate', enquiredDate);
      return apiRequest<ShopListResponse>(`/sales/shops?${qs.toString()}`);
    },
  });

  const handleInlineStatusChange = async (shop: ShopItem, nextStatus: ShopStatus) => {
    setStatusFeedback(null);
    const prev = qc.getQueryData<ShopListResponse>(queryKey);
    setUpdatingShopId(shop.id);
    if (prev) {
      qc.setQueryData<ShopListResponse>(queryKey, {
        ...prev,
        items: prev.items.map((s) => (s.id === shop.id ? { ...s, status: nextStatus } : s)),
      });
    }
    try {
      await apiRequest(`/sales/shops/${shop.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setStatusFeedback({
        type: 'success',
        message: `Updated "${shop.shopName}" status to ${nextStatus}.`,
      });
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['projects'] });
    } catch (err) {
      if (prev) qc.setQueryData(queryKey, prev);
      setStatusFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update shop status',
      });
    } finally {
      setUpdatingShopId(null);
    }
  };

  const saveMutation = useMutation({
    mutationFn: (payload: Partial<ShopItem>) => {
      const body: Record<string, unknown> = {
        shopName: payload.shopName,
        projectName: payload.projectName,
        spokenTo: payload.spokenTo,
        contactNumber: payload.contactNumber,
        address: payload.address ?? '',
        status: payload.status ?? 'Not Discussed',
        followUpRequired: Boolean(payload.followUpDate),
        followUpDate: payload.followUpDate || null,
        lastEnquiredDate: payload.lastEnquiredDate || todayIso(),
        clientRemark: payload.clientRemark ?? '',
      };
      if (payload.salesPersonType) {
        body.salesPersonType = payload.salesPersonType;
        if (payload.salesPersonType === 'OTHER') {
          body.salesPersonName = (payload.salesPersonName ?? '').trim();
        } else if (payload.salesPersonType === 'SALES_EXECUTIVE') {
          body.salesPersonEmployeeId = payload.salesPersonEmployeeId ?? null;
          body.salesPersonName = payload.salesPersonName ?? '';
        }
      }
      if (payload.id) {
        return apiRequest(`/sales/shops/${payload.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiRequest('/sales/shops', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setModalShop(null);
      setDrawerShop(null);
      void qc.invalidateQueries({ queryKey: ['sales', 'shops'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const shops = data?.items ?? [];
  const statusCounts = data?.statusCounts ?? {};
  const totalStatusCount = statusCounts.ALL ?? shops.length;

  const getSalesPersonDisplay = (shop: ShopItem) => {
    if (shop.salesPersonLabel) return shop.salesPersonLabel;
    if (shop.salesPersonType === 'OTHER') return shop.salesPersonName || 'Other';
    if (shop.salesPersonType === 'SALES_EXECUTIVE') {
      return shop.salesPersonName
        ? `Sales Executive (${shop.salesPersonName})`
        : 'Sales Executive';
    }
    return 'Sales Manager';
  };

  const handleSave = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modalShop) return;
    const errs: FieldErrors = {};
    if ((modalShop.shopName ?? '').trim().length < 2) {
      errs.shopName = 'Shop / Company Name must be at least 2 characters';
    }
    if ((modalShop.projectName ?? '').trim().length < 2) {
      errs.projectName = 'Project Name must be at least 2 characters';
    }
    if (!(modalShop.spokenTo ?? '').trim()) {
      errs.spokenTo = 'Spoken To is required';
    }
    if (!isValidPhone(modalShop.contactNumber ?? '')) {
      errs.contactNumber = 'Contact Number must be a valid 6–20 digit phone number';
    }
    if (
      modalShop.salesPersonType === 'OTHER' &&
      (modalShop.salesPersonName ?? '').trim().length < 2
    ) {
      errs.salesPersonName = 'Sales Person Name is required when Other is selected';
    }
    if (Object.keys(errs).length > 0) {
      setShopFieldErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setShopFieldErrors({});
    saveMutation.mutate(modalShop, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setShopFieldErrors(parsed.fieldErrors);
      },
    });
  };

  return (
    <AppShell breadcrumbs={['Sales Management', 'Shop Profiles']}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-sales-light text-sales-text flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">storefront</span>
          </div>
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <h1 className="font-headline text-headline-lg">Shop Profiles</h1>
              <Badge variant="sales">{shops.length} Shops</Badge>
            </div>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Master directory of commercial prospects, follow-up schedules, and project conversion
              statuses.
            </p>
          </div>
        </div>
        <Button
          variant="sales"
          icon="add_business"
          onClick={() => {
            setShopFieldErrors({});
            setModalShop({
              shopName: '',
              projectName: '',
              spokenTo: '',
              contactNumber: '',
              address: '',
              status: 'Not Discussed',
              followUpDate: '',
              lastEnquiredDate: todayIso(),
              clientRemark: '',
              salesPersonType: 'SALES_MANAGER',
              salesPersonName: '',
            });
          }}
        >
          Add Shop
        </Button>
      </div>

      <Card className="p-lg flex flex-wrap items-center justify-between gap-md">
        <div className="relative flex items-center w-full sm:w-80">
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-secondary absolute left-md pointer-events-none">
            search
          </span>
          <input
            type="search"
            placeholder="Search shop, project, contact, or remark..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated pl-2xl pr-md py-sm text-body-md"
          />
        </div>
        <div className="flex flex-wrap items-center gap-sm w-full sm:w-auto">
          <div className="w-56">
            <ResponsiveSelect
              ariaLabel="Filter by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: `All Statuses (${totalStatusCount})` },
                ...ACTIVE_SHOP_FILTER_STATUSES.map((s) => ({
                  value: s,
                  label: `${s} (${statusCounts[s] ?? 0})`,
                })),
              ]}
            />
          </div>
          <div className="w-44">
            <ResponsiveSelect
              ariaLabel="Filter by follow-up"
              value={followUpFilter}
              onChange={setFollowUpFilter}
              options={[
                { value: '', label: 'Follow-up: All' },
                { value: 'required', label: 'Follow-up Required' },
                { value: 'due_today', label: 'Due Today' },
              ]}
            />
          </div>
          <input
            type="date"
            aria-label="Filter by last enquired date"
            value={enquiredDate}
            onChange={(e) => setEnquiredDate(e.target.value)}
            className="rounded border border-light-border dark:border-dark-border bg-light-card dark:bg-dark-elevated px-md py-sm text-body-md"
          />
        </div>
      </Card>

      {statusFeedback && (
        <div
          className={`px-lg py-sm rounded-lg border text-body-sm flex items-center justify-between ${
            statusFeedback.type === 'error'
              ? 'bg-danger-light/60 border-danger text-danger-text'
              : 'bg-success-light/60 border-success text-success-text'
          }`}
        >
          <span>{statusFeedback.message}</span>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="underline text-label-sm"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoading && <LoadingSkeleton rows={5} />}
      {error && <ErrorBanner message={error.message} onRetry={() => void refetch()} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">Shop / Company Name</th>
                  <th className="px-lg py-md text-label-md">Project</th>
                  <th className="px-lg py-md text-label-md">Sales Person</th>
                  <th className="px-lg py-md text-label-md">Project Payment Details</th>
                  <th className="px-lg py-md text-label-md">Spoken To</th>
                  <th className="px-lg py-md text-label-md">Status</th>
                  <th className="px-lg py-md text-label-md">Follow-up Date</th>
                  <th className="px-lg py-md text-label-md">Contact Number</th>
                  <th className="px-lg py-md text-label-md">Client Remark</th>
                  <th className="px-lg py-md text-label-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {shops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-light-elevated/60">
                    <td className="px-lg py-md font-medium">{shop.shopName}</td>
                    <td className="px-lg py-md">{shop.projectName}</td>
                    <td className="px-lg py-md text-body-sm">{getSalesPersonDisplay(shop)}</td>
                    <td className="px-lg py-md text-body-sm">
                      <div className="flex flex-col gap-0.5 tabular-nums whitespace-nowrap">
                        <span>
                          Total: <strong>{formatCurrencyINR(shop.projectTotalAmount ?? 0)}</strong>
                        </span>
                        <span className="text-success-text">
                          Paid: {formatCurrencyINR(shop.projectPaidAmount ?? 0)}
                        </span>
                        <span
                          className={
                            (shop.projectUnpaidAmount ?? 0) > 0
                              ? 'text-danger-text'
                              : 'text-light-on-surface-secondary'
                          }
                        >
                          Unpaid: {formatCurrencyINR(shop.projectUnpaidAmount ?? 0)}
                        </span>
                      </div>
                    </td>
                    <td className="px-lg py-md">{shop.spokenTo}</td>
                    <td className="px-lg py-md">
                      <StatusDropdown
                        ariaLabel={`Update status for ${shop.shopName}`}
                        value={shop.status}
                        options={SHOP_EDIT_STATUSES}
                        loading={updatingShopId === shop.id}
                        onChange={(nextStatus) => void handleInlineStatusChange(shop, nextStatus)}
                      />
                    </td>
                    <td className="px-lg py-md text-body-sm tabular-nums">
                      {formatDate(shop.followUpDate)}
                    </td>
                    <td className="px-lg py-md text-body-sm tabular-nums">{shop.contactNumber}</td>
                    <td className="px-lg py-md text-body-sm text-light-on-surface-secondary max-w-xs truncate">
                      {shop.clientRemark || '—'}
                    </td>
                    <td className="px-lg py-md text-right">
                      <div className="inline-flex items-center gap-sm">
                        <button
                          type="button"
                          onClick={() => setDrawerShop(shop)}
                          className="text-sales-text hover:underline font-label text-label-md"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShopFieldErrors({});
                            setModalShop(shop);
                          }}
                          className="text-light-on-surface-secondary hover:text-light-on-surface font-label text-label-md"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {shops.length === 0 && (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No shop profiles match your current search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={data?.page ?? page}
            pageSize={data?.pageSize ?? DEFAULT_PAGE_SIZE}
            totalRecords={data?.totalRecords ?? shops.length}
            totalPages={data?.totalPages}
            onPageChange={setPage}
            itemLabel="shops"
          />
        </Card>
      )}

      <Drawer
        open={Boolean(drawerShop)}
        onClose={() => setDrawerShop(null)}
        title={drawerShop?.shopName ?? ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerShop(null)}>
              Close
            </Button>
            <Button
              variant="sales"
              onClick={() => {
                if (drawerShop) {
                  setModalShop(drawerShop);
                  setDrawerShop(null);
                }
              }}
            >
              Edit Shop
            </Button>
          </>
        }
      >
        {drawerShop && (
          <div className="flex flex-col gap-md text-body-md">
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Project Name
              </span>
              <span>{drawerShop.projectName}</span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Sales Person
              </span>
              <span>{getSalesPersonDisplay(drawerShop)}</span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Project Payment Details
              </span>
              <span className="tabular-nums text-body-sm">
                Total: {formatCurrencyINR(drawerShop.projectTotalAmount ?? 0)} • Paid:{' '}
                {formatCurrencyINR(drawerShop.projectPaidAmount ?? 0)} • Unpaid:{' '}
                {formatCurrencyINR(drawerShop.projectUnpaidAmount ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">Status</span>
              <Badge variant={getShopStatusBadgeVariant(drawerShop.status)}>
                {drawerShop.status}
              </Badge>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">Spoken To</span>
              <span>
                {drawerShop.spokenTo} ({drawerShop.contactNumber})
              </span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">Address</span>
              <span>{drawerShop.address || '—'}</span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Last Enquired Date
              </span>
              <span className="tabular-nums">{formatDate(drawerShop.lastEnquiredDate)}</span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Client Remark
              </span>
              <span>{drawerShop.clientRemark || '—'}</span>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(modalShop)}
        onClose={() => setModalShop(null)}
        title={modalShop?.id ? 'Edit Shop Profile' : 'Add Shop Profile'}
        maxWidth="max-w-lg"
      >
        {modalShop && (
          <form className="flex flex-col gap-md" onSubmit={handleSave} noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Shop / Company Name"
                name="shopName"
                value={modalShop.shopName ?? ''}
                error={shopFieldErrors.shopName}
                onChange={(e) => setModalShop({ ...modalShop, shopName: e.target.value })}
                required
              />
              <InputField
                label="Project Name"
                name="projectName"
                value={modalShop.projectName ?? ''}
                error={shopFieldErrors.projectName}
                onChange={(e) => setModalShop({ ...modalShop, projectName: e.target.value })}
                required
              />
              <InputField
                label="Spoken To"
                name="spokenTo"
                value={modalShop.spokenTo ?? ''}
                error={shopFieldErrors.spokenTo}
                onChange={(e) => setModalShop({ ...modalShop, spokenTo: e.target.value })}
                required
              />
              <InputField
                label="Contact Number"
                name="contactNumber"
                value={modalShop.contactNumber ?? ''}
                error={shopFieldErrors.contactNumber}
                onChange={(e) => setModalShop({ ...modalShop, contactNumber: e.target.value })}
                required
              />
              <SelectField
                label="Status"
                value={modalShop.status ?? 'Not Discussed'}
                onChange={(e) =>
                  setModalShop({ ...modalShop, status: e.target.value as ShopStatus })
                }
              >
                {SHOP_EDIT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectField>
              <InputField
                label="Follow-up Date"
                type="date"
                value={modalShop.followUpDate ?? ''}
                onChange={(e) => setModalShop({ ...modalShop, followUpDate: e.target.value })}
              />
            </div>

            <div className="flex flex-col gap-sm rounded-md border border-light-border dark:border-dark-border p-md bg-light-surface dark:bg-dark-elevated">
              <span className="font-label text-label-md">Sales Person</span>
              {modalShop.salesPersonType === 'SALES_EXECUTIVE' && (
                <p className="text-body-sm text-sales-text font-medium">
                  Assigned Executive:{' '}
                  {modalShop.salesPersonName || 'Sales Executive'} (preserved unless reassigned)
                </p>
              )}
              <div className="flex flex-wrap items-center gap-lg">
                <label className="inline-flex items-center gap-sm cursor-pointer text-body-md">
                  <input
                    type="radio"
                    name="salesPersonType"
                    value="SALES_MANAGER"
                    checked={(modalShop.salesPersonType ?? 'SALES_MANAGER') === 'SALES_MANAGER'}
                    onChange={() => {
                      setShopFieldErrors((prev) => {
                        const { salesPersonName: _removed, ...rest } = prev;
                        return rest;
                      });
                      setModalShop({
                        ...modalShop,
                        salesPersonType: 'SALES_MANAGER' as SalesPersonType,
                        salesPersonName: '',
                      });
                    }}
                  />
                  <span>Sales Manager</span>
                </label>
                <label className="inline-flex items-center gap-sm cursor-pointer text-body-md">
                  <input
                    type="radio"
                    name="salesPersonType"
                    value="OTHER"
                    checked={modalShop.salesPersonType === 'OTHER'}
                    onChange={() =>
                      setModalShop({
                        ...modalShop,
                        salesPersonType: 'OTHER' as SalesPersonType,
                      })
                    }
                  />
                  <span>Other</span>
                </label>
              </div>
              {modalShop.salesPersonType === 'OTHER' && (
                <InputField
                  label="Sales Person Name"
                  name="salesPersonName"
                  value={modalShop.salesPersonName ?? ''}
                  error={shopFieldErrors.salesPersonName}
                  onChange={(e) => {
                    setModalShop({ ...modalShop, salesPersonName: e.target.value });
                    if (shopFieldErrors.salesPersonName) {
                      setShopFieldErrors((prev) => {
                        const { salesPersonName: _removed, ...rest } = prev;
                        return rest;
                      });
                    }
                  }}
                  placeholder="Enter sales person name"
                  required
                />
              )}
            </div>
            <InputField
              label="Address"
              value={modalShop.address ?? ''}
              onChange={(e) => setModalShop({ ...modalShop, address: e.target.value })}
            />
            <TextareaField
              label="Client Remark"
              rows={3}
              value={modalShop.clientRemark ?? ''}
              onChange={(e) => setModalShop({ ...modalShop, clientRemark: e.target.value })}
            />
            {saveMutation.error && <ErrorBanner message={saveMutation.error.message} />}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setModalShop(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="sales" loading={saveMutation.isPending}>
                Save Shop
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
