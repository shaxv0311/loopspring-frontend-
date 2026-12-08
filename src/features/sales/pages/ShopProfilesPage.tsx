import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../../lib/api-client";
import { useAuthStore } from "../../../stores/auth.store";
import {
  formatCurrencyINR,
  formatDate,
  todayIso,
} from "../../../lib/formatters";
import { AppShell } from "../../../components/layout/AppShell";
import { Badge, getShopStatusBadgeVariant } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import {
  InputField,
  SelectField,
  TextareaField,
} from "../../../components/ui/Input";
import { Drawer, Modal } from "../../../components/ui/Modal";
import {
  DEFAULT_PAGE_SIZE,
  PaginationBar,
} from "../../../components/ui/PaginationBar";
import { ResponsiveSelect } from "../../../components/ui/ResponsiveSelect";
import { StatusDropdown } from "../../../components/ui/StatusDropdown";
import {
  ErrorBanner,
  LoadingSkeleton,
} from "../../../components/feedback/StatusStates";
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  isValidPhone,
  type FieldErrors,
} from "../../../lib/validation";
import {
  ACTIVE_SHOP_FILTER_STATUSES,
  SALES_HISTORY_OUTCOME_STATUSES,
  SHOP_EDIT_STATUSES,
  type SalesPersonType,
  type ShopItem,
  type ShopStatus,
} from "../../../types/sales";

type ShopListResponse = {
  items: ShopItem[];
  statusCounts?: Record<string, number>;
  page?: number;
  pageSize?: number;
  totalRecords?: number;
  totalPages?: number;
};

type ShopTransaction = {
  id: string;
  projectId: string;
  transactionDate: string;
  transactionType: string;
  amount: number;
  paymentMode: string;
  description: string;
  referenceNumber: string;
  recordedBy: string;
};

function readShopListState(): { search?: string; statusFilter?: string; followUpFilter?: string; enquiredDate?: string; page?: number; showArchived?: boolean } {
  try { return JSON.parse(sessionStorage.getItem("loopspring:shop-profiles") ?? "{}"); } catch { return {}; }
}

export function ShopProfilesPage() {
  const qc = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const isAdmin = currentUser?.role === "ADMIN";
  const [search, setSearch] = useState(() => readShopListState().search ?? "");
  const [statusFilter, setStatusFilter] = useState(() => readShopListState().statusFilter ?? "ALL");
  const [followUpFilter, setFollowUpFilter] = useState(() => readShopListState().followUpFilter ?? "");
  const [enquiredDate, setEnquiredDate] = useState(() => readShopListState().enquiredDate ?? "");
  const [page, setPage] = useState(() => Math.max(1, Number(readShopListState().page ?? 1)));
  const [showArchived, setShowArchived] = useState(() => Boolean(readShopListState().showArchived));
  const didMountFilters = useRef(false);
  const [financialSort, setFinancialSort] = useState<{
    field: "estimated" | "paid" | "balance";
    direction: "asc" | "desc";
  } | null>(null);

  useEffect(() => {
    if (didMountFilters.current) setPage(1);
    didMountFilters.current = true;
  }, [search, statusFilter, followUpFilter, enquiredDate]);
  useEffect(() => {
    sessionStorage.setItem("loopspring:shop-profiles", JSON.stringify({ search, statusFilter, followUpFilter, enquiredDate, page, showArchived }));
  }, [search, statusFilter, followUpFilter, enquiredDate, page, showArchived]);
  const [drawerShop, setDrawerShop] = useState<ShopItem | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({ transactionDate: todayIso(), amount: "", paymentMode: "Bank Transfer", description: "" });
  const [editingPayment, setEditingPayment] = useState<ShopTransaction | null>(null);
  const [editingPaymentForm, setEditingPaymentForm] = useState({ transactionDate: "", amount: "", paymentMode: "Bank Transfer", description: "", referenceNumber: "" });
  const [deletingPayment, setDeletingPayment] = useState<ShopTransaction | null>(null);
  const paymentSubmitLock = useRef(false);
  const [modalShop, setModalShop] = useState<Partial<ShopItem> | null>(null);
  const [shopFieldErrors, setShopFieldErrors] = useState<FieldErrors>({});
  const [updatingShopId, setUpdatingShopId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const queryKey = [
    "sales",
    "shops",
    search,
    statusFilter,
    followUpFilter,
    enquiredDate,
    page,
    showArchived,
  ] as const;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(DEFAULT_PAGE_SIZE),
      });
      if (showArchived) qs.set("archived", "true");
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (followUpFilter) qs.set("followUp", followUpFilter);
      if (enquiredDate) qs.set("lastEnquiredDate", enquiredDate);
      return apiRequest<ShopListResponse>(`/sales/shops?${qs.toString()}`);
    },
  });

  const managerDirectoryQuery = useQuery({
    queryKey: ["sales", "managers"],
    queryFn: () => apiRequest<{ items: Array<{ id: string; fullName: string }> }>("/sales/managers"),
    enabled: isAdmin,
  });

  const transactionsQuery = useQuery({
    queryKey: ["sales", "shop-transactions", drawerShop?.id],
    enabled: Boolean(drawerShop?.id),
    queryFn: () => apiRequest<ShopTransaction[]>(`/sales/shops/${drawerShop!.id}/transactions`),
  });
  const paymentMutation = useMutation({
    mutationFn: () => {
      if (!drawerShop) throw new Error("Select a shop first");
      if (paymentSubmitLock.current) throw new Error("Payment submission is already in progress");
      paymentSubmitLock.current = true;
      return apiRequest(`/sales/shops/${drawerShop.id}/transactions`, {
        method: "POST",
        body: JSON.stringify({ ...paymentForm, amount: Number(paymentForm.amount) }),
      });
    },
    onSuccess: async () => {
      setPaymentModalOpen(false);
      setPaymentForm({ transactionDate: todayIso(), amount: "", paymentMode: "Bank Transfer", description: "" });
      setStatusFeedback({ type: "success", message: "Payment recorded successfully." });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["sales", "shop-transactions", drawerShop?.id] }),
        qc.invalidateQueries({ queryKey: ["sales", "shops"] }),
        qc.invalidateQueries({ queryKey: ["sales", "history"] }),
        qc.invalidateQueries({ queryKey: ["projects"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (err) => setStatusFeedback({ type: "error", message: err instanceof Error ? err.message : "Failed to record payment." }),
    onSettled: () => { paymentSubmitLock.current = false; },
  });
  const editPaymentMutation = useMutation({
    mutationFn: () => {
      if (!editingPayment) throw new Error("Select a payment first");
      return apiRequest(`/projects/${editingPayment.projectId}/transactions/${editingPayment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ ...editingPaymentForm, amount: Number(editingPaymentForm.amount) }),
      });
    },
    onSuccess: async () => {
      setEditingPayment(null);
      setStatusFeedback({ type: "success", message: "Payment updated successfully." });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["sales", "shop-transactions", drawerShop?.id] }),
        qc.invalidateQueries({ queryKey: ["sales", "shops"] }),
        qc.invalidateQueries({ queryKey: ["sales", "history"] }),
        qc.invalidateQueries({ queryKey: ["projects"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (err) => setStatusFeedback({ type: "error", message: err instanceof Error ? err.message : "Failed to update payment." }),
  });
  const deletePaymentMutation = useMutation({
    mutationFn: () => {
      if (!deletingPayment) throw new Error("Select a payment first");
      return apiRequest(`/projects/${deletingPayment.projectId}/transactions/${deletingPayment.id}`, { method: "DELETE" });
    },
    onSuccess: async () => {
      setDeletingPayment(null);
      setStatusFeedback({ type: "success", message: "Payment deleted successfully." });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["sales", "shop-transactions", drawerShop?.id] }),
        qc.invalidateQueries({ queryKey: ["sales", "shops"] }),
        qc.invalidateQueries({ queryKey: ["sales", "history"] }),
        qc.invalidateQueries({ queryKey: ["projects"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
    onError: (err) => setStatusFeedback({ type: "error", message: err instanceof Error ? err.message : "Failed to delete payment." }),
  });

  const handleInlineStatusChange = async (
    shop: ShopItem,
    nextStatus: ShopStatus,
  ) => {
    setStatusFeedback(null);
    const prev = qc.getQueryData<ShopListResponse>(queryKey);
    setUpdatingShopId(shop.id);
    if (prev) {
      qc.setQueryData<ShopListResponse>(queryKey, {
        ...prev,
        items: prev.items.map((s) =>
          s.id === shop.id ? { ...s, status: nextStatus } : s,
        ),
      });
    }
    try {
      await apiRequest(`/sales/shops/${shop.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setStatusFeedback({
        type: "success",
        message: `Updated "${shop.shopName}" status to ${nextStatus}.`,
      });
      void qc.invalidateQueries({ queryKey: ["sales", "shops"] });
      void qc.invalidateQueries({ queryKey: ["sales", "history"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (err) {
      if (prev) qc.setQueryData(queryKey, prev);
      setStatusFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to update shop status",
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
        address: payload.address ?? "",
        status: payload.status ?? "Not Discussed",
        followUpRequired: Boolean(payload.followUpDate),
        followUpDate: payload.followUpDate || null,
        lastEnquiredDate: payload.lastEnquiredDate || todayIso(),
        clientRemark: payload.clientRemark ?? "",
        // Database numeric values may arrive as strings; always send JSON numbers,
        // preserving zero instead of passing through a string like "0.00".
        extraProjectAmount: Number(payload.extraProjectAmount ?? 0),
      };
      if (payload.salesPersonType) {
        body.salesPersonType = payload.salesPersonType;
        if (payload.salesPersonType === "OTHER") {
          body.salesPersonName = (payload.salesPersonName ?? "").trim();
        } else if (payload.salesPersonType === "SALES_MANAGER") {
          body.salesPersonEmployeeId = payload.salesPersonEmployeeId || null;
        } else if (payload.salesPersonType === "SALES_EXECUTIVE") {
          body.salesPersonEmployeeId = payload.salesPersonEmployeeId ?? null;
          body.salesPersonName = payload.salesPersonName ?? "";
        }
      }
      if (payload.id) {
        return apiRequest(`/sales/shops/${payload.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
      }
      return apiRequest("/sales/shops", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setModalShop(null);
      setDrawerShop(null);
      void qc.invalidateQueries({ queryKey: ["sales", "shops"] });
      void qc.invalidateQueries({ queryKey: ["sales", "history"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const shops = financialSort ? [...(data?.items ?? [])].sort((a, b) => {
    const value = (shop: ShopItem) =>
      financialSort.field === "estimated"
        ? (shop.projectTotalAmount ?? 0)
        : financialSort.field === "paid"
          ? (shop.projectPaidAmount ?? 0)
          : (shop.projectUnpaidAmount ?? 0);
    return (value(a) - value(b)) * (financialSort.direction === "asc" ? 1 : -1);
  }) : (data?.items ?? []);
  const sortButton = (
    title: string,
    field: "estimated" | "paid" | "balance",
  ) => (
    <button
      type="button"
      className="inline-flex items-center gap-xs"
      onClick={() =>
        setFinancialSort((current) => ({
          field,
          direction:
            current?.field === field && current.direction === "asc"
              ? "desc"
              : "asc",
        }))
      }
    >
      {title}
      <span
        aria-label={`Sort ${title} ${financialSort?.field === field ? financialSort.direction : "ascending"}`}
      >
        {financialSort?.field === field
          ? financialSort.direction === "asc"
            ? "↑"
            : "↓"
          : "↕"}
      </span>
    </button>
  );
  const statusCounts = data?.statusCounts ?? {};
  const totalStatusCount = statusCounts.ALL ?? shops.length;

  const getSalesPersonDisplay = (shop: ShopItem) => {
    if (shop.salesPersonLabel) return shop.salesPersonLabel;
    if (shop.salesPersonType === "OTHER")
      return shop.salesPersonName || "—";
    return shop.salesPersonName || "—";
  };

  const handleSave = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modalShop) return;
    const errs: FieldErrors = {};
    if ((modalShop.shopName ?? "").trim().length < 2) {
      errs.shopName = "Shop / Company Name must be at least 2 characters";
    }
    if ((modalShop.projectName ?? "").trim().length < 2) {
      errs.projectName = "Project Name must be at least 2 characters";
    }
    if (!(modalShop.spokenTo ?? "").trim()) {
      errs.spokenTo = "Spoken To is required";
    }
    if (!isValidPhone(modalShop.contactNumber ?? "")) {
      errs.contactNumber =
        "Contact Number must be a valid 6–20 digit phone number";
    }
    if (
      modalShop.extraProjectAmount !== undefined &&
      (!Number.isFinite(Number(modalShop.extraProjectAmount)) ||
        Number(modalShop.extraProjectAmount) < 0)
    ) {
      errs.extraProjectAmount =
        "Project Estimated Amount must be at least 0";
    }
    if (
      modalShop.salesPersonType === "OTHER" &&
      (modalShop.salesPersonName ?? "").trim().length < 2
    ) {
      errs.salesPersonName =
        "Sales Person Name is required when Other is selected";
    }
    if (isAdmin && modalShop.salesPersonType === "SALES_MANAGER" && !modalShop.salesPersonEmployeeId) {
      errs.salesPersonEmployeeId = "Select the assigned Sales Manager";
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
        if (Object.keys(parsed.fieldErrors).length > 0)
          setShopFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const openShopForEdit = (shop: ShopItem) => {
    setShopFieldErrors({});
    setModalShop({
      ...shop,
      extraProjectAmount: Number(shop.extraProjectAmount ?? 0),
    });
  };

  return (
    <AppShell breadcrumbs={["Sales Management", "Shop Profiles"]}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div className="w-11 h-11 rounded-md bg-sales-light text-sales-text flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">
              storefront
            </span>
          </div>
          <div className="flex flex-col gap-xs">
            <div className="flex items-center gap-sm">
              <h1 className="font-headline text-headline-lg">Shop Profiles</h1>
              <Badge variant="sales">{shops.length} Shops</Badge>
            </div>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Master directory of commercial prospects, follow-up schedules, and
              project conversion statuses.
            </p>
          </div>
        </div>
        <Button
          variant="sales"
          icon="add_business"
          onClick={() => {
            setShopFieldErrors({});
            setModalShop({
              shopName: "",
              projectName: "",
              spokenTo: "",
              contactNumber: "",
              address: "",
              status: "Not Discussed",
              followUpDate: "",
              lastEnquiredDate: todayIso(),
              clientRemark: "",
              extraProjectAmount: 0,
              salesPersonType: "SALES_MANAGER",
              salesPersonEmployeeId: currentUser?.role === "SALES_MANAGER" ? currentUser.employeeId : "",
              salesPersonName: "",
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
                { value: "ALL", label: `All Statuses (${totalStatusCount})` },
                ...(showArchived ? SALES_HISTORY_OUTCOME_STATUSES : ACTIVE_SHOP_FILTER_STATUSES).map((s) => ({
                  value: s,
                  label: `${s} (${statusCounts[s] ?? 0})`,
                })),
              ]}
            />
          </div>
          <Button variant="secondary" onClick={() => {
            setShowArchived((current) => !current);
            setStatusFilter("ALL");
            setFollowUpFilter("");
            setPage(1);
          }}>{showArchived ? "Show Active Shops" : "Show Archived Shops"}</Button>
          <div className="w-44">
            <ResponsiveSelect
              ariaLabel="Filter by follow-up"
              value={followUpFilter}
              onChange={setFollowUpFilter}
              options={[
                { value: "", label: "Follow-up: All" },
                { value: "required", label: "Follow-up Required" },
                { value: "due_today", label: "Due Today" },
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
            statusFeedback.type === "error"
              ? "bg-danger-light/60 border-danger text-danger-text"
              : "bg-success-light/60 border-success text-success-text"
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
      {error && (
        <ErrorBanner message={error.message} onRetry={() => void refetch()} />
      )}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto overflow-y-hidden">
            <SerialNumberTable className="w-full text-left border-collapse">
              <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                <tr>
                  <th className="px-lg py-md text-label-md">
                    Shop / Company Name
                  </th>
                  <th className="px-lg py-md text-label-md">Project</th>
                  <th className="px-lg py-md text-label-md">Sales Person</th>
                  <th className="px-lg py-md text-label-md">
                    {sortButton("Estimated Amount", "estimated")}
                  </th>
                  <th className="px-lg py-md text-label-md">
                    {sortButton("Paid Amount", "paid")}
                  </th>
                  <th className="px-lg py-md text-label-md">
                    {sortButton("Balance Amount", "balance")}
                  </th>
                  <th className="px-lg py-md text-label-md">Spoken To</th>
                  <th className="px-lg py-md text-label-md">Status</th>
                  <th className="px-lg py-md text-label-md">Follow-up Date</th>
                  <th className="px-lg py-md text-label-md">Contact Number</th>
                  <th className="px-lg py-md text-label-md text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-border">
                {shops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-light-elevated/60">
                    <td className="px-lg py-md font-medium">{shop.shopName}</td>
                    <td className="px-lg py-md">{shop.projectName}</td>
                    <td className="px-lg py-md text-body-sm">
                      {getSalesPersonDisplay(shop)}
                    </td>
                    <td className="px-lg py-md text-right tabular-nums whitespace-nowrap">
                      {formatCurrencyINR(shop.projectTotalAmount ?? 0)}
                    </td>
                    <td className="px-lg py-md text-right tabular-nums text-success-text whitespace-nowrap">
                      {formatCurrencyINR(shop.projectPaidAmount ?? 0)}
                    </td>
                    <td className="px-lg py-md text-right tabular-nums whitespace-nowrap">
                      {formatCurrencyINR(shop.projectUnpaidAmount ?? 0)}
                    </td>
                    <td className="px-lg py-md">{shop.spokenTo}</td>
                    <td className="px-lg py-md">
                      {showArchived ? <Badge variant={getShopStatusBadgeVariant(shop.status)}>{shop.status}</Badge> : <StatusDropdown
                        ariaLabel={`Update status for ${shop.shopName}`}
                        value={shop.status}
                        options={SHOP_EDIT_STATUSES}
                        loading={updatingShopId === shop.id}
                        onChange={(nextStatus) =>
                          void handleInlineStatusChange(shop, nextStatus)
                        }
                      />}
                    </td>
                    <td className="px-lg py-md text-body-sm tabular-nums">
                      {formatDate(shop.followUpDate)}
                    </td>
                    <td className="px-lg py-md text-body-sm tabular-nums">
                      {shop.contactNumber}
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
                        {!showArchived && <button
                          type="button"
                          onClick={() => openShopForEdit(shop)}
                          className="text-light-on-surface-secondary hover:text-light-on-surface font-label text-label-md"
                        >Edit</button>}
                      </div>
                    </td>
                  </tr>
                ))}
                {shops.length === 0 && (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-lg py-xl text-center text-body-sm text-light-on-surface-secondary"
                    >
                      No shop profiles match your current search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </SerialNumberTable>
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
        title={drawerShop?.shopName ?? ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerShop(null)}>
              Close
            </Button>
            {!showArchived && <Button
              variant="sales"
              onClick={() => {
                if (drawerShop) {
                  openShopForEdit(drawerShop);
                  setDrawerShop(null);
                }
              }}
            >Edit Shop</Button>}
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
                Total: {formatCurrencyINR(drawerShop.projectTotalAmount ?? 0)} •
                Paid: {formatCurrencyINR(drawerShop.projectPaidAmount ?? 0)} •
                Unpaid: {formatCurrencyINR(drawerShop.projectUnpaidAmount ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Project Estimated Amount
              </span>
              <span className="tabular-nums">
                {formatCurrencyINR(Number(drawerShop.extraProjectAmount ?? 0))}
              </span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Status
              </span>
              <Badge variant={getShopStatusBadgeVariant(drawerShop.status)}>
                {drawerShop.status}
              </Badge>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Spoken To
              </span>
              <span>
                {drawerShop.spokenTo} ({drawerShop.contactNumber})
              </span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Address
              </span>
              <span>{drawerShop.address || "—"}</span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Last Enquired Date
              </span>
              <span className="tabular-nums">
                {formatDate(drawerShop.lastEnquiredDate)}
              </span>
            </div>
            <div>
              <span className="text-label-md text-light-on-surface-secondary block">
                Client Remark
              </span>
              <span>{drawerShop.clientRemark || "—"}</span>
            </div>
            <section className="flex flex-col gap-sm border-t border-light-border pt-md">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <h3 className="font-headline text-headline-sm">Transactions</h3>
                <Button variant="sales" onClick={() => {
                  setPaymentForm({ transactionDate: todayIso(), amount: "", paymentMode: "Bank Transfer", description: "" });
                  setPaymentModalOpen(true);
                }}>Add Payment</Button>
              </div>
              {transactionsQuery.isLoading && <p className="text-body-sm text-light-on-surface-secondary">Loading transactions…</p>}
              {transactionsQuery.error && <ErrorBanner message={transactionsQuery.error.message} onRetry={() => void transactionsQuery.refetch()} />}
              {!transactionsQuery.isLoading && !transactionsQuery.error && (
                <div className="overflow-x-auto rounded border border-light-border">
                  <SerialNumberTable className="w-full min-w-[680px] text-left border-collapse ls-table text-body-sm">
                    <thead className="sticky top-0 bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                      <tr>
                        <th className="px-md py-sm text-label-sm">Payment Date</th>
                        <th className="px-md py-sm text-label-sm text-right">Payment Amount (INR)</th>
                        <th className="px-md py-sm text-label-sm">Payment Mode</th>
                        <th className="px-md py-sm text-label-sm">Description / Remarks</th>
                        <th className="px-md py-sm text-label-sm">Recorded By</th>
                        <th className="px-md py-sm text-label-sm text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-border">
                      {(transactionsQuery.data ?? []).map((transaction) => (
                        <tr key={transaction.id}>
                          <td className="px-md py-sm whitespace-nowrap">{formatDate(transaction.transactionDate)}</td>
                          <td className="px-md py-sm text-right tabular-nums">{formatCurrencyINR(transaction.amount)}</td>
                          <td className="px-md py-sm">{transaction.paymentMode || "—"}</td>
                          <td className="px-md py-sm">{transaction.description || "—"}</td>
                          <td className="px-md py-sm">{transaction.recordedBy || "—"}</td>
                          <td className="px-md py-sm text-right whitespace-nowrap">
                            {isAdmin ? <div className="inline-flex items-center gap-sm">
                              <button type="button" className="text-sales-text hover:underline" onClick={() => {
                                setEditingPayment(transaction);
                                setEditingPaymentForm({ transactionDate: transaction.transactionDate, amount: String(transaction.amount), paymentMode: transaction.paymentMode || "Bank Transfer", description: transaction.description || "", referenceNumber: transaction.referenceNumber || "" });
                              }}>Edit</button>
                              <button type="button" className="text-danger-text hover:underline" onClick={() => setDeletingPayment(transaction)}>Delete</button>
                            </div> : "—"}
                          </td>
                        </tr>
                      ))}
                      {(transactionsQuery.data ?? []).length === 0 && <tr><td className="px-md py-lg text-center text-light-on-surface-secondary" colSpan={6}>No payments recorded.</td></tr>}
                    </tbody>
                  </SerialNumberTable>
                </div>
              )}
            </section>
          </div>
        )}
      </Drawer>

      <Modal open={Boolean(editingPayment)} onClose={() => { if (!editPaymentMutation.isPending) setEditingPayment(null); }} title="Edit Payment" maxWidth="max-w-md">
        {editingPayment && <form className="flex flex-col gap-md" onSubmit={(event) => {
          event.preventDefault();
          const amount = Number(editingPaymentForm.amount);
          if (!Number.isFinite(amount) || amount <= 0) {
            setStatusFeedback({ type: "error", message: "Payment amount must be greater than zero." });
            return;
          }
          editPaymentMutation.mutate();
        }}>
          <InputField label="Payment Date" type="date" value={editingPaymentForm.transactionDate} onChange={(event) => setEditingPaymentForm({ ...editingPaymentForm, transactionDate: event.target.value })} required />
          <InputField label="Amount (INR)" type="number" min="0.01" step="0.01" value={editingPaymentForm.amount} onChange={(event) => setEditingPaymentForm({ ...editingPaymentForm, amount: event.target.value })} required />
          {['Cheque', 'Card', 'Adjustment'].includes(editingPaymentForm.paymentMode) ? (
            <div className="flex flex-col gap-xs"><span className="font-label text-label-md">Historical Payment Mode</span><span className="text-body-md">{editingPaymentForm.paymentMode}</span></div>
          ) : <SelectField label="Payment Mode" value={editingPaymentForm.paymentMode} onChange={(event) => setEditingPaymentForm({ ...editingPaymentForm, paymentMode: event.target.value })}>
            {['Bank Transfer', 'UPI', 'Cash'].map((mode) => <option key={mode}>{mode}</option>)}
          </SelectField>}
          <TextareaField label="Description / Remarks (Optional)" value={editingPaymentForm.description} onChange={(event) => setEditingPaymentForm({ ...editingPaymentForm, description: event.target.value })} />
          {editPaymentMutation.error && <ErrorBanner message={editPaymentMutation.error.message} />}
          <div className="flex justify-end gap-sm">
            <Button type="button" variant="secondary" disabled={editPaymentMutation.isPending} onClick={() => setEditingPayment(null)}>Cancel</Button>
            <Button type="submit" variant="sales" loading={editPaymentMutation.isPending} disabled={editPaymentMutation.isPending}>Save Changes</Button>
          </div>
        </form>}
      </Modal>

      <Modal open={Boolean(deletingPayment)} onClose={() => { if (!deletePaymentMutation.isPending) setDeletingPayment(null); }} title="Delete Payment" maxWidth="max-w-sm">
        {deletingPayment && <div className="flex flex-col gap-md">
          <p className="text-body-md">Delete the payment of {formatCurrencyINR(deletingPayment.amount)} recorded on {formatDate(deletingPayment.transactionDate)}?</p>
          {deletePaymentMutation.error && <ErrorBanner message={deletePaymentMutation.error.message} />}
          <div className="flex justify-end gap-sm">
            <Button variant="secondary" disabled={deletePaymentMutation.isPending} onClick={() => setDeletingPayment(null)}>Cancel</Button>
            <Button variant="destructive" loading={deletePaymentMutation.isPending} disabled={deletePaymentMutation.isPending} onClick={() => deletePaymentMutation.mutate()}>Delete Payment</Button>
          </div>
        </div>}
      </Modal>

      <Modal open={paymentModalOpen} onClose={() => { if (!paymentMutation.isPending) setPaymentModalOpen(false); }} title="Add Payment" maxWidth="max-w-md">
        <form className="flex flex-col gap-md" onSubmit={(event) => {
          event.preventDefault();
          const amount = Number(paymentForm.amount);
          if (!paymentForm.transactionDate || !Number.isFinite(amount) || amount <= 0) {
            setStatusFeedback({ type: "error", message: "Enter a payment date and an amount greater than zero." });
            return;
          }
          if (!paymentSubmitLock.current) paymentMutation.mutate();
        }}>
          <InputField label="Payment Date" type="date" value={paymentForm.transactionDate} onChange={(event) => setPaymentForm({ ...paymentForm, transactionDate: event.target.value })} required />
          <InputField label="Amount (INR)" type="number" min="0.01" step="0.01" value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} required />
          <SelectField label="Payment Mode" value={paymentForm.paymentMode} onChange={(event) => setPaymentForm({ ...paymentForm, paymentMode: event.target.value })}>
            {['Bank Transfer', 'UPI', 'Cash'].map((mode) => <option key={mode}>{mode}</option>)}
          </SelectField>
          <TextareaField label="Description / Remarks (Optional)" value={paymentForm.description} onChange={(event) => setPaymentForm({ ...paymentForm, description: event.target.value })} />
          {paymentMutation.error && <ErrorBanner message={paymentMutation.error.message} />}
          <div className="flex justify-end gap-sm">
            <Button type="button" variant="secondary" disabled={paymentMutation.isPending} onClick={() => setPaymentModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="sales" loading={paymentMutation.isPending} disabled={paymentMutation.isPending}>Save Payment</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(modalShop)}
        onClose={() => setModalShop(null)}
        title={modalShop?.id ? "Edit Shop Profile" : "Add Shop Profile"}
        maxWidth="max-w-lg"
      >
        {modalShop && (
          <form
            className="flex flex-col gap-md"
            onSubmit={handleSave}
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <InputField
                label="Shop / Company Name"
                name="shopName"
                value={modalShop.shopName ?? ""}
                error={shopFieldErrors.shopName}
                onChange={(e) =>
                  setModalShop({ ...modalShop, shopName: e.target.value })
                }
                required
              />
              <InputField
                label="Project Name"
                name="projectName"
                value={modalShop.projectName ?? ""}
                error={shopFieldErrors.projectName}
                onChange={(e) =>
                  setModalShop({ ...modalShop, projectName: e.target.value })
                }
                required
              />
              <InputField
                label="Spoken To"
                name="spokenTo"
                value={modalShop.spokenTo ?? ""}
                error={shopFieldErrors.spokenTo}
                onChange={(e) =>
                  setModalShop({ ...modalShop, spokenTo: e.target.value })
                }
                required
              />
              <InputField
                label="Contact Number"
                name="contactNumber"
                value={modalShop.contactNumber ?? ""}
                error={shopFieldErrors.contactNumber}
                onChange={(e) =>
                  setModalShop({ ...modalShop, contactNumber: e.target.value })
                }
                required
              />
              <SelectField
                label="Status"
                value={modalShop.status ?? "Not Discussed"}
                onChange={(e) =>
                  setModalShop({
                    ...modalShop,
                    status: e.target.value as ShopStatus,
                  })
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
                value={modalShop.followUpDate ?? ""}
                onChange={(e) =>
                  setModalShop({ ...modalShop, followUpDate: e.target.value })
                }
              />
            </div>

            <div className="flex flex-col gap-sm rounded-md border border-light-border dark:border-dark-border p-md bg-light-surface dark:bg-dark-elevated">
              <span className="font-label text-label-md">Sales Person</span>
              {modalShop.salesPersonType === "SALES_EXECUTIVE" && (
                <p className="text-body-sm text-sales-text font-medium">
                  Assigned Executive:{" "}
                  {modalShop.salesPersonName || "—"} (preserved
                  unless reassigned)
                </p>
              )}
              <div className="flex flex-wrap items-center gap-lg">
                <label className="inline-flex items-center gap-sm cursor-pointer text-body-md">
                  <input
                    type="radio"
                    name="salesPersonType"
                    value="SALES_MANAGER"
                    checked={
                      (modalShop.salesPersonType ?? "SALES_MANAGER") ===
                      "SALES_MANAGER"
                    }
                    onChange={() => {
                      setShopFieldErrors((prev) => {
                        const { salesPersonName: _removed, ...rest } = prev;
                        return rest;
                      });
                      setModalShop({
                        ...modalShop,
                        salesPersonType: "SALES_MANAGER" as SalesPersonType,
                        salesPersonEmployeeId: modalShop.salesPersonType === "SALES_MANAGER"
                          ? modalShop.salesPersonEmployeeId
                          : currentUser?.role === "SALES_MANAGER" ? currentUser.employeeId : "",
                        salesPersonName: modalShop.salesPersonType === "OTHER" ? "" : modalShop.salesPersonName ?? "",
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
                    checked={modalShop.salesPersonType === "OTHER"}
                    onChange={() =>
                      setModalShop({
                        ...modalShop,
                        salesPersonType: "OTHER" as SalesPersonType,
                      })
                    }
                  />
                  <span>Other</span>
                </label>
              </div>
              {isAdmin && modalShop.salesPersonType === "SALES_MANAGER" && (
                <SelectField
                  label="Assigned Sales Manager"
                  value={modalShop.salesPersonEmployeeId ?? ""}
                  error={shopFieldErrors.salesPersonEmployeeId}
                  onChange={(event) => setModalShop({ ...modalShop, salesPersonEmployeeId: event.target.value })}
                >
                  <option value="">Select Sales Manager</option>
                  {(managerDirectoryQuery.data?.items ?? []).map((manager) => (
                    <option key={manager.id} value={manager.id}>{manager.fullName}</option>
                  ))}
                </SelectField>
              )}
              {modalShop.salesPersonType === "OTHER" && (
                <InputField
                  label="Sales Person Name"
                  name="salesPersonName"
                  value={modalShop.salesPersonName ?? ""}
                  error={shopFieldErrors.salesPersonName}
                  onChange={(e) => {
                    setModalShop({
                      ...modalShop,
                      salesPersonName: e.target.value,
                    });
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
              value={modalShop.address ?? ""}
              onChange={(e) =>
                setModalShop({ ...modalShop, address: e.target.value })
              }
            />
            <InputField
              label="Project Estimated Amount (INR)"
              name="extraProjectAmount"
              type="number"
              min="0"
              step="0.01"
              value={
                modalShop.extraProjectAmount == null
                  ? ""
                  : String(modalShop.extraProjectAmount)
              }
              error={shopFieldErrors.extraProjectAmount}
              onChange={(e) =>
                setModalShop({
                  ...modalShop,
                  extraProjectAmount:
                    e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
            />
            <TextareaField
              label="Client Remark"
              rows={3}
              value={modalShop.clientRemark ?? ""}
              onChange={(e) =>
                setModalShop({ ...modalShop, clientRemark: e.target.value })
              }
            />
            {saveMutation.error && (
              <ErrorBanner message={saveMutation.error.message} />
            )}
            <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
              <Button variant="secondary" onClick={() => setModalShop(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="sales"
                loading={saveMutation.isPending}
              >
                Save Shop
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
