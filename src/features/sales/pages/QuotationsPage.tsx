import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDownloadBinary, apiRequest } from "../../../lib/api-client";
import { useAvailableYears } from "../../../lib/use-available-years";
import { formatDate, todayIso } from "../../../lib/formatters";
import { saveBinaryFile } from "../../../lib/platform/files";
import { AppShell } from "../../../components/layout/AppShell";
import { LoopSpringLogo } from "../../../components/ui/LoopSpringLogo";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import {
  InputField,
  SelectField,
  TextareaField,
} from "../../../components/ui/Input";
import { Modal } from "../../../components/ui/Modal";
import {
  DEFAULT_PAGE_SIZE,
  PaginationBar,
} from "../../../components/ui/PaginationBar";
import { ResponsiveSelect } from "../../../components/ui/ResponsiveSelect";
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from "../../../components/feedback/StatusStates";
import {
  extractApiFieldErrors,
  type FieldErrors,
} from "../../../lib/validation";
import type {
  CompanyDetails,
  QuotationDescriptionPoint,
  QuotationItem,
  ShopItem,
} from "../../../types/sales";

interface DraftDescriptionPoint {
  description: string;
  amount: string;
}

function getValidUntil(q: Pick<QuotationItem, "validUntil">): string {
  return q.validUntil;
}

function getQuotationValidityStatus(validUntil: string): "Valid" | "Expired" {
  return validUntil >= todayIso() ? "Valid" : "Expired";
}

function formatQuotationTotal(value: number | string): string {
  const amount = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function QuotationA4Document({
  quotationNumber,
  issuedDate,
  validUntil,
  shopName,
  clientName,
  clientContact,
  clientEmail,
  clientAddress,
  salespersonName,
  salespersonPhone,
  projectName,
  projectTimeline,
  descriptionPoints,
  amount,
  company,
}: {
  quotationNumber: string;
  issuedDate: string;
  validUntil: string;
  shopName?: string;
  clientName: string;
  clientContact: string;
  clientEmail: string;
  clientAddress: string;
  salespersonName: string;
  salespersonPhone: string;
  projectName: string;
  projectTimeline: string;
  descriptionPoints: QuotationDescriptionPoint[];
  amount: number;
  company: CompanyDetails;
}) {
  return (
    <article className="bg-light-card text-light-on-surface border border-light-border rounded shadow-sm p-xl sm:p-2xl flex flex-col gap-xl max-w-2xl mx-auto">
      <header className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-md pb-lg border-b-2 border-light-sidebar relative">
        <div
          className="absolute -top-3 left-0 right-0 h-1 rounded"
          style={{ background: "linear-gradient(90deg, #6D2FCD, #C33EC3)" }}
        />
        <div className="flex items-start gap-md min-w-0">
          <LoopSpringLogo gradient className="w-10 h-10 shrink-0" />
          <div className="flex flex-col gap-xs min-w-0">
            <span className="font-headline text-headline-sm text-light-on-surface">
              {company.companyName || "Company Name"}
            </span>
            {company.companyAddress && (
              <span className="text-body-sm text-light-on-surface-secondary whitespace-pre-line">
                {company.companyAddress}
              </span>
            )}
            {company.companyEmail && (
              <span className="text-body-sm text-light-on-surface-secondary">
                {company.companyEmail}
              </span>
            )}
            {company.companyPhone && (
              <span className="text-body-sm text-light-on-surface-secondary">
                Phone: {company.companyPhone}
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <span
            className="font-headline text-headline-md block"
            style={{ color: "#6D2FCD" }}
          >
            QUOTATION
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-secondary tabular-nums block">
            {quotationNumber === "NEW" ? "#DRAFT" : `#${quotationNumber}`} |{" "}
            {formatDate(issuedDate)}
          </span>
          <span className="text-body-sm text-light-on-surface-secondary">
            Valid Until: {formatDate(validUntil)}
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-xs">
        <span className="font-label text-label-sm text-light-on-surface-secondary uppercase tracking-wider">
          Prepared For
        </span>
        <span className="font-headline text-headline-md text-light-on-surface">
          {clientName || "Client / Company Name"}
        </span>
        {shopName && (
          <span className="text-body-sm text-light-on-surface-secondary">
            Shop: {shopName}
          </span>
        )}
        <span className="text-body-md text-light-on-surface-secondary">
          {clientContact || "Contact details"}
        </span>
        {clientEmail && (
          <span className="text-body-sm text-light-on-surface-secondary">
            {clientEmail}
          </span>
        )}
        {clientAddress && (
          <span className="text-body-sm text-light-on-surface-secondary whitespace-pre-line">
            {clientAddress}
          </span>
        )}
      </div>

      {(salespersonName || salespersonPhone) && (
        <section className="border-t border-light-border pt-md flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-on-surface-secondary uppercase tracking-wider">
            Salesperson Information
          </span>
          {salespersonName && (
            <span className="text-body-md text-light-on-surface">
              {salespersonName}
            </span>
          )}
          {salespersonPhone && (
            <span className="text-body-sm text-light-on-surface-secondary">
              {salespersonPhone}
            </span>
          )}
        </section>
      )}

      <section className="border-t border-light-border pt-md flex flex-col gap-xs">
        <span className="font-label text-label-sm text-light-on-surface-secondary uppercase tracking-wider">
          Project Information
        </span>
        {projectName && (
          <span className="text-body-md text-light-on-surface">
            {projectName}
          </span>
        )}
        {projectTimeline && (
          <span className="text-body-sm text-light-on-surface-secondary">
            Project Timeline: {projectTimeline}
          </span>
        )}
      </section>

      <div className="border border-light-border rounded overflow-hidden">
        <SerialNumberTable className="w-full text-left border-collapse ls-table">
          <thead className="bg-light-elevated border-b border-light-border">
            <tr>
              <th className="px-lg py-md text-label-md text-light-on-surface">
                Description
              </th>
              <th className="px-lg py-md text-label-md text-light-on-surface text-right">
                Amount (INR)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-border">
            {descriptionPoints.map((point, index) => (
              <tr key={index}>
                <td className="px-lg py-md text-light-on-surface align-top whitespace-pre-wrap">
                  {point.description || "Description point"}
                </td>
                <td className="px-lg py-md text-light-on-surface text-right align-top tabular-nums whitespace-nowrap">
                  {point.amount === undefined || point.amount === null
                    ? ""
                    : formatQuotationTotal(point.amount)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-light-elevated">
              <td className="px-lg py-md text-right font-label text-label-md">
                Total Project Amount
              </td>
              <td className="px-lg py-md text-right font-headline font-semibold tabular-nums">
                {formatQuotationTotal(amount)}
              </td>
            </tr>
          </tfoot>
        </SerialNumberTable>
      </div>

      <section className="border-t border-light-border pt-md flex flex-wrap items-start justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <span className="font-label text-label-sm text-light-on-surface-secondary uppercase tracking-wider">
            Bank and Payment Information
          </span>
          {company.bankName && (
            <span className="text-body-sm text-light-on-surface-secondary">
              Bank: {company.bankName}
            </span>
          )}
          {company.accountHolderName && (
            <span className="text-body-sm text-light-on-surface-secondary">
              Account Holder: {company.accountHolderName}
            </span>
          )}
          {company.accountNumber && (
            <span className="text-body-sm text-light-on-surface-secondary">
              Account Number: {company.accountNumber}
            </span>
          )}
          {company.ifscCode && (
            <span className="text-body-sm text-light-on-surface-secondary">
              IFSC: {company.ifscCode}
            </span>
          )}
          {company.upiId && (
            <span className="text-body-sm text-light-on-surface-secondary">
              UPI Number: {company.upiId}
            </span>
          )}
        </div>
        {company.upiQrDataUrl && (
          <img
            src={company.upiQrDataUrl}
            alt="UPI QR code"
            className="w-20 h-20 object-contain border border-light-border rounded p-xs"
          />
        )}
      </section>
    </article>
  );
}
const PAGE_SIZE = DEFAULT_PAGE_SIZE;

export function QuotationsPage() {
  const availableQuotationYears = useAvailableYears("quotations");
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingQuotation, setViewingQuotation] =
    useState<QuotationItem | null>(null);
  const [savedQuotationsOpen, setSavedQuotationsOpen] = useState(false);
  const [activeNumber, setActiveNumber] = useState("NEW");
  const [issuedDate, setIssuedDate] = useState(todayIso());
  const [validUntil, setValidUntil] = useState("");
  const [shopId, setShopId] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [salespersonName, setSalespersonName] = useState("");
  const [salespersonPhone, setSalespersonPhone] = useState("");
  const [salespersonLookupShopId, setSalespersonLookupShopId] = useState<
    string | null
  >(null);
  const [projectName, setProjectName] = useState("");
  const [projectAmount, setProjectAmount] = useState("0");
  const [projectTimeline, setProjectTimeline] = useState("");
  const [descriptionPoints, setDescriptionPoints] = useState<
    DraftDescriptionPoint[]
  >([{ description: "", amount: "" }]);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "Valid" | "Expired">(
    "ALL",
  );
  const [quotationMonth, setQuotationMonth] = useState("ALL");
  const [quotationYear, setQuotationYear] = useState(
    String(new Date().getFullYear()),
  );
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ["sales", "quotations"],
    queryFn: () => apiRequest<{ items: QuotationItem[] }>("/sales/quotations"),
  });

  const shopsQuery = useQuery({
    queryKey: ["sales", "shops", "for-quote"],
    queryFn: () => apiRequest<{ items: ShopItem[] }>("/sales/shops"),
  });

  const salespersonQuery = useQuery({
    queryKey: ["sales", "shops", salespersonLookupShopId, "salesperson"],
    queryFn: () =>
      apiRequest<{ salespersonName: string; salespersonPhone: string }>(
        `/sales/shops/${salespersonLookupShopId}/salesperson`,
      ),
    enabled: Boolean(salespersonLookupShopId),
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (!salespersonLookupShopId || !salespersonQuery.data) return;
    setSalespersonName(salespersonQuery.data.salespersonName ?? "");
    setSalespersonPhone(salespersonQuery.data.salespersonPhone ?? "");
  }, [salespersonLookupShopId, salespersonQuery.data]);

  const companyQuery = useQuery({
    queryKey: ["sales", "quotation-company-details"],
    queryFn: () =>
      apiRequest<CompanyDetails>("/sales/quotations/company-details"),
  });

  const quotationForCompany =
    viewingQuotation ??
    (editingId
      ? (listQuery.data?.items.find((item) => item.id === editingId) ?? null)
      : null);
  const quotationCompanyQuery = useQuery({
    queryKey: ["sales", "quotation-company-details", quotationForCompany?.id],
    queryFn: () =>
      apiRequest<CompanyDetails>(
        `/sales/quotations/${quotationForCompany!.id}/company-details`,
      ),
    enabled: Boolean(quotationForCompany),
  });

  const breakdownTotal = Number(
    descriptionPoints
      .reduce(
        (sum, point) =>
          sum +
          (point.amount.trim() === ""
            ? 0
            : Number(Number(point.amount).toFixed(2))),
        0,
      )
      .toFixed(2),
  );
  const effectiveAmount = Number(projectAmount);
  const selectedShopName =
    shopsQuery.data?.items.find((shop) => shop.id === shopId)?.shopName ?? "";

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        shopId: shopId || null,
        clientName,
        clientContact,
        clientEmail: clientEmail.trim() || null,
        clientAddress: clientAddress.trim() || null,
        salespersonName: salespersonName.trim() || null,
        salespersonPhone: salespersonPhone.trim() || null,
        projectName: projectName.trim() || null,
        projectAmount: effectiveAmount,
        projectTimeline: projectTimeline.trim() || null,
        projectDescription: descriptionPoints
          .map((point) => point.description.trim())
          .join("\n"),
        descriptionPoints: descriptionPoints.map((point) => ({
          description: point.description.trim(),
          ...(point.amount.trim() !== ""
            ? { amount: Number(Number(point.amount).toFixed(2)) }
            : {}),
        })),
        quotedAmount: effectiveAmount,
        issuedDate,
        validUntil,
      };
      if (editingId) {
        return apiRequest<QuotationItem>(`/sales/quotations/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      }
      return apiRequest<QuotationItem>("/sales/quotations", {
        method: "POST",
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
          : `Quotation #${saved.quotationNumber} created and saved.`,
      );
      void qc.invalidateQueries({ queryKey: ["sales", "quotations"] });
    },
  });

  const loadQuotationForEdit = (q: QuotationItem) => {
    setSaveMessage(null);
    setFieldErrors({});
    setEditingId(q.id);
    setActiveNumber(q.quotationNumber);
    setShopId(q.shopId ?? "");
    setSalespersonLookupShopId(null);
    setClientName(q.clientName);
    setClientContact(q.clientContact);
    setClientEmail(q.clientEmail ?? "");
    setClientAddress(q.clientAddress ?? "");
    setSalespersonName(q.salespersonName ?? "");
    setSalespersonPhone(q.salespersonPhone ?? "");
    setProjectName(q.projectName ?? "");
    setProjectAmount(String(q.projectAmount ?? q.quotedAmount));
    setProjectTimeline(q.projectTimeline ?? "");
    setIssuedDate(q.issuedDate);
    setValidUntil(getValidUntil(q));
    setDescriptionPoints(
      Array.isArray(q.descriptionPoints) && q.descriptionPoints.length > 0
        ? q.descriptionPoints.map((point) => ({
            description: point.description,
            amount: point.amount == null ? "" : String(point.amount),
          }))
        : [
            {
              description: q.projectDescription,
              amount: String(Number(q.quotedAmount)),
            },
          ],
    );
    window.scrollTo?.({ top: 0, behavior: "smooth" });
    document.querySelector('[data-testid="app-main-scroll"]')?.scrollTo?.({
      top: 0,
      behavior: "smooth",
    });
  };

  const resetNew = () => {
    setSaveMessage(null);
    setFieldErrors({});
    setEditingId(null);
    setActiveNumber("NEW");
    setShopId("");
    setClientName("");
    setClientContact("");
    setClientEmail("");
    setClientAddress("");
    setSalespersonName("");
    setSalespersonPhone("");
    setSalespersonLookupShopId(null);
    setProjectName("");
    setProjectAmount("0");
    setProjectTimeline("");
    setIssuedDate(todayIso());
    setValidUntil("");
    setDescriptionPoints([{ description: "", amount: "" }]);
  };

  const filteredQuotations = useMemo(() => {
    const items = listQuery.data?.items ?? [];
    const q = listSearch.trim().toLowerCase();
    return items.filter((item) => {
      const status = getQuotationValidityStatus(getValidUntil(item));
      if (statusFilter !== "ALL" && status !== statusFilter) return false;
      const [itemYear, itemMonth] = item.issuedDate.split("-");
      if (quotationYear !== "ALL" && itemYear !== quotationYear) return false;
      if (quotationMonth !== "ALL" && itemMonth !== quotationMonth)
        return false;
      if (!q) return true;
      return (
        item.quotationNumber.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        (item.shopName ?? "").toLowerCase().includes(q)
      );
    });
  }, [
    listQuery.data?.items,
    listSearch,
    statusFilter,
    quotationMonth,
    quotationYear,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredQuotations.length / PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);
  const paginatedQuotations = filteredQuotations.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const companyDetails: CompanyDetails = companyQuery.data ?? {
    versionId: null,
    companyName: "",
    companyEmail: "",
    companyAddress: "",
    companyPhone: "",
    bankName: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    upiQrDataUrl: null,
    upiId: null,
  };
  const historicalCompanyDetails: CompanyDetails =
    quotationCompanyQuery.data ?? {
      companyName: "",
      companyEmail: "",
      companyAddress: "",
      companyPhone: "",
      bankName: "",
      accountHolderName: "",
      accountNumber: "",
      ifscCode: "",
      upiQrDataUrl: null,
      upiId: null,
    };

  const downloadPdfById = async (id: string, quotationNumber: string) => {
    setPdfLoading(true);
    try {
      const bytes = await apiDownloadBinary(`/sales/quotations/${id}/pdf`);
      await saveBinaryFile({
        bytes,
        defaultFilename: `${quotationNumber}.pdf`,
        mimeType: "application/pdf",
        filterName: "PDF Document",
        extensions: ["pdf"],
      });
    } finally {
      setPdfLoading(false);
    }
  };

  const validateQuotationForm = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (clientName.trim().length < 2)
      errs.clientName = "Client / Company Name must be at least 2 characters";
    if (clientContact.trim().length < 2)
      errs.clientContact = "Client Contact is required (min 2 characters)";
    if (
      clientEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())
    )
      errs.clientEmail = "Enter a valid email address";
    if (
      !projectAmount.trim() ||
      !Number.isFinite(effectiveAmount) ||
      effectiveAmount < 0 ||
      effectiveAmount > 9999999999.99
    )
      errs.projectAmount = "Enter a valid non-negative project amount";
    if (descriptionPoints.length === 0) {
      errs.descriptionPoints = "Add at least one description point";
    }
    descriptionPoints.forEach((point, index) => {
      if (!point.description.trim())
        errs[`descriptionPoint${index}`] = "Description is required";
      if (
        point.amount.trim() !== "" &&
        (!Number.isFinite(Number(point.amount)) ||
          Number(point.amount) < 0 ||
          Number(point.amount) > 9999999999.99)
      ) {
        errs[`amountPoint${index}`] = "Enter a non-negative amount";
      }
    });
    if (!validUntil) errs.validUntil = "Valid Until Date is required";
    else if (validUntil < issuedDate)
      errs.validUntil = "Expiry date cannot be earlier than quotation date";
    if (!issuedDate) errs.issuedDate = "Quotation Date is required";
    if (breakdownTotal > effectiveAmount)
      errs.descriptionPoints =
        "Point amount breakdown cannot exceed the total project amount";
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
      const bytes = await apiDownloadBinary(
        `/sales/quotations/${target.id}/pdf`,
      );
      await saveBinaryFile({
        bytes,
        defaultFilename: `${target.quotationNumber}.pdf`,
        mimeType: "application/pdf",
        filterName: "PDF Document",
        extensions: ["pdf"],
      });
    } catch (err) {
      const parsed = extractApiFieldErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0)
        setFieldErrors(parsed.fieldErrors);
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
        if (Object.keys(parsed.fieldErrors).length > 0)
          setFieldErrors(parsed.fieldErrors);
      },
    });
  };

  const addDescriptionPoint = () => {
    setDescriptionPoints((prev) => [...prev, { description: "", amount: "" }]);
  };

  const updateDescriptionPoint = (
    idx: number,
    patch: Partial<DraftDescriptionPoint>,
  ) => {
    setDescriptionPoints((prev) =>
      prev.map((point, i) => (i === idx ? { ...point, ...patch } : point)),
    );
  };

  const removeDescriptionPoint = (idx: number) => {
    setDescriptionPoints((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <AppShell breadcrumbs={["Sales Management", "Quotation Maker"]}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex items-center gap-md">
          <div
            className="w-11 h-11 rounded-md flex items-center justify-center shrink-0"
            style={{
              background: "linear-gradient(135deg, #6D2FCD, #C33EC3)",
              color: "white",
            }}
          >
            <LoopSpringLogo className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg">Quotation Maker</h1>
            <p className="font-body text-body-md text-light-on-surface-secondary">
              Create, edit, and export branded quotations with manually selected
              expiry dates.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <Button
            variant="secondary"
            icon="list_alt"
            onClick={() => setSavedQuotationsOpen(true)}
          >
            Saved Quotations
          </Button>
          <Button variant="secondary" icon="add" onClick={resetNew}>
            New Quotation
          </Button>
          <Button
            variant="sales"
            icon="picture_as_pdf"
            loading={pdfLoading}
            style={{ background: "linear-gradient(90deg, #6D2FCD, #C33EC3)" }}
            onClick={() => void handleSaveAndDownloadPdf()}
          >
            Save &amp; Download PDF
          </Button>
        </div>
      </div>

      {saveMessage && (
        <div className="px-lg py-sm rounded-lg border bg-success-light/50 border-success text-success-text text-body-sm flex items-center justify-between">
          <span>{saveMessage}</span>
          <button
            type="button"
            onClick={() => setSaveMessage(null)}
            className="underline text-label-sm"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Split Form + Live A4 Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <Card className="lg:col-span-5 p-xl flex flex-col gap-lg">
          <h2 className="font-headline text-headline-md pb-sm border-b border-light-border">
            Quotation Details (
            {activeNumber === "NEW" ? "Draft" : `#${activeNumber}`})
          </h2>
          <form
            className="flex flex-col gap-md"
            onSubmit={handleSubmit}
            noValidate
          >
            <InputField
              label="Quotation Number"
              value={
                activeNumber === "NEW"
                  ? "Assigned automatically when saved"
                  : activeNumber
              }
              readOnly
            />
            <SelectField
              label="Link Shop Profile (Optional)"
              value={shopId}
              onChange={(e) => {
                const id = e.target.value;
                setShopId(id);
                setSalespersonLookupShopId(id || null);
                setSalespersonName("");
                setSalespersonPhone("");
                const found = shopsQuery.data?.items.find((s) => s.id === id);
                if (found) {
                  setClientName(found.shopName);
                  setClientContact(
                    `${found.spokenTo} | ${found.contactNumber}`,
                  );
                  setClientAddress(found.address ?? "");
                  setProjectName(found.projectName);
                }
              }}
            >
              <option value="">Standalone / Unlinked Client</option>
              {(shopsQuery.data?.items ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shopName} - {s.projectName}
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
                if (fieldErrors.clientName)
                  setFieldErrors({ ...fieldErrors, clientName: "" });
              }}
              required
            />
            <InputField
              label="Client Contact Number"
              name="clientContact"
              value={clientContact}
              error={fieldErrors.clientContact}
              onChange={(e) => {
                setClientContact(e.target.value);
                if (fieldErrors.clientContact)
                  setFieldErrors({ ...fieldErrors, clientContact: "" });
              }}
              required
            />
            <InputField
              label="Client Email (Optional)"
              name="clientEmail"
              type="email"
              value={clientEmail}
              error={fieldErrors.clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
            />
            <TextareaField
              label="Client Address (Optional)"
              rows={3}
              maxLength={5000}
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
            />
            <InputField
              label="Quotation Date"
              name="issuedDate"
              type="date"
              value={issuedDate}
              max={validUntil || undefined}
              error={fieldErrors.issuedDate}
              onChange={(e) => setIssuedDate(e.target.value)}
              required
            />
            <InputField
              label="Valid Until Date"
              name="validUntil"
              type="date"
              value={validUntil}
              min={issuedDate}
              error={fieldErrors.validUntil}
              onChange={(event) => setValidUntil(event.target.value)}
              required
            />

            <section className="flex flex-col gap-md border-t border-light-border pt-md">
              <h3 className="font-label text-label-md">
                Salesperson Information
              </h3>
              <InputField
                label="Salesperson Name"
                value={salespersonName}
                readOnly
                hint={
                  salespersonLookupShopId
                    ? "Loaded from the selected Shop Profile"
                    : "Select a Shop Profile to load salesperson details"
                }
              />
              <InputField
                label="Salesperson Phone Number"
                value={salespersonPhone}
                type="tel"
                readOnly
                hint={
                  salespersonQuery.isFetching
                    ? "Loading salesperson details…"
                    : "Loaded from the assigned employee or company settings"
                }
              />
            </section>

            <section className="flex flex-col gap-md border-t border-light-border pt-md">
              <h3 className="font-label text-label-md">Project Information</h3>
              <InputField
                label="Project Name"
                value={projectName}
                maxLength={200}
                onChange={(e) => setProjectName(e.target.value)}
              />
              <InputField
                label="Total Project Amount (INR)"
                type="number"
                min="0"
                max="9999999999.99"
                step="0.01"
                value={projectAmount}
                error={fieldErrors.projectAmount}
                onChange={(e) => setProjectAmount(e.target.value)}
                required
              />
              <InputField
                label="Project Timeline"
                placeholder="e.g. 30 Days or 2 Months"
                maxLength={100}
                value={projectTimeline}
                onChange={(e) => setProjectTimeline(e.target.value)}
              />
            </section>

            <div className="flex flex-col gap-sm pt-xs border-t border-light-border">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md">
                  Description Points
                </span>
                <button
                  type="button"
                  onClick={addDescriptionPoint}
                  className="text-sales-text hover:underline font-label text-label-sm flex items-center gap-xs"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    add_circle
                  </span>
                  Add Point
                </button>
              </div>
              {descriptionPoints.map((point, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-sm items-start rounded border border-light-border p-sm"
                >
                  <div className="sm:col-span-7">
                    <TextareaField
                      label={`Description ${index + 1}`}
                      rows={2}
                      maxLength={1000}
                      value={point.description}
                      error={fieldErrors[`descriptionPoint${index}`]}
                      onChange={(event) =>
                        updateDescriptionPoint(index, {
                          description: event.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <InputField
                      label="Amount (INR) (Optional)"
                      type="number"
                      min="0"
                      max="9999999999.99"
                      step="0.01"
                      value={point.amount}
                      error={fieldErrors[`amountPoint${index}`]}
                      onChange={(event) =>
                        updateDescriptionPoint(index, {
                          amount: event.target.value,
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove description point ${index + 1}`}
                    onClick={() => removeDescriptionPoint(index)}
                    className="sm:col-span-1 text-danger-text hover:opacity-80 flex justify-center pt-lg"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      delete
                    </span>
                  </button>
                </div>
              ))}
              {fieldErrors.descriptionPoints && (
                <span role="alert" className="text-body-sm text-danger-text">
                  {fieldErrors.descriptionPoints}
                </span>
              )}
              <p className="text-body-sm text-light-on-surface-secondary">
                Point amounts are an optional breakdown and are not added to the
                project total.
              </p>
              <div className="flex justify-end font-label text-label-md">
                Total Project Amount: {formatQuotationTotal(effectiveAmount)}
              </div>
            </div>
            {saveMutation.error && (
              <ErrorBanner message={saveMutation.error.message} />
            )}
            <div className="flex flex-wrap items-center gap-sm">
              <Button
                type="submit"
                variant="sales"
                loading={saveMutation.isPending}
                style={{
                  background: "linear-gradient(90deg, #6D2FCD, #C33EC3)",
                }}
              >
                {editingId ? "Update Saved Quotation" : "Save Quotation"}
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
            validUntil={validUntil}
            shopName={selectedShopName}
            clientName={clientName}
            clientContact={clientContact}
            clientEmail={clientEmail}
            clientAddress={clientAddress}
            salespersonName={salespersonName}
            salespersonPhone={salespersonPhone}
            projectName={projectName}
            projectTimeline={projectTimeline}
            descriptionPoints={descriptionPoints.map((point) => ({
              description: point.description,
              ...(point.amount.trim() !== ""
                ? { amount: Number(Number(point.amount).toFixed(2)) }
                : {}),
            }))}
            amount={effectiveAmount}
            company={editingId ? historicalCompanyDetails : companyDetails}
          />
        </div>
      </section>

      <Modal
        open={savedQuotationsOpen}
        onClose={() => setSavedQuotationsOpen(false)}
        title={`Saved Quotations (${filteredQuotations.length})`}
        maxWidth="max-w-6xl"
      >
        <Card className="overflow-hidden">
          <div className="p-md border-b border-light-border flex flex-wrap items-center justify-between gap-md">
            <div className="flex flex-wrap items-center gap-sm w-full">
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
                  placeholder="Search quotation #, client, or shop..."
                  className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-elevated pl-2xl pr-md py-xs text-body-sm"
                />
              </div>
              <div className="w-40">
                <ResponsiveSelect
                  ariaLabel="Filter quotation month"
                  value={quotationMonth}
                  onChange={(value) => {
                    setQuotationMonth(value);
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Months" },
                    ...Array.from({ length: 12 }, (_, index) => ({
                      value: String(index + 1).padStart(2, "0"),
                      label: new Date(2000, index, 1).toLocaleString("en-US", {
                        month: "long",
                      }),
                    })),
                  ]}
                />
              </div>
              <div className="w-32">
                <ResponsiveSelect
                  ariaLabel="Filter quotation year"
                  value={quotationYear}
                  onChange={(value) => {
                    setQuotationYear(value);
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Years" },
                    ...availableQuotationYears.map((year) => ({
                      value: String(year),
                      label: String(year),
                    })),
                  ]}
                />
              </div>
              <div className="w-40">
                <ResponsiveSelect
                  ariaLabel="Filter quotation status"
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v as "ALL" | "Valid" | "Expired");
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Statuses" },
                    { value: "Valid", label: "Valid" },
                    { value: "Expired", label: "Expired" },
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

          {!listQuery.isLoading &&
            !listQuery.error &&
            filteredQuotations.length === 0 && (
              <div className="p-xl">
                <EmptyState
                  icon="request_quote"
                  title={
                    listSearch.trim() ||
                    statusFilter !== "ALL" ||
                    quotationMonth !== "ALL" ||
                    quotationYear !== "ALL"
                      ? "No matching quotations found"
                      : "No saved quotations yet"
                  }
                  description={
                    listSearch.trim() ||
                    statusFilter !== "ALL" ||
                    quotationMonth !== "ALL" ||
                    quotationYear !== "ALL"
                      ? "Try clearing or adjusting your search query and status filter."
                      : "Create and save a quotation above to view, edit, and export PDFs here."
                  }
                />
              </div>
            )}

          {!listQuery.isLoading &&
            !listQuery.error &&
            filteredQuotations.length > 0 && (
              <>
                <div className="overflow-x-auto">
                  <SerialNumberTable className="w-full text-left border-collapse ls-table">
                    <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border">
                      <tr>
                        <th className="px-lg py-md text-label-md">
                          Quotation #
                        </th>
                        <th className="px-lg py-md text-label-md">
                          Client / Company
                        </th>
                        <th className="px-lg py-md text-label-md">
                          Quotation Date
                        </th>
                        <th className="px-lg py-md text-label-md">Shop Name</th>
                        <th className="px-lg py-md text-label-md">
                          Salesperson
                        </th>
                        <th className="px-lg py-md text-label-md text-right">
                          Total Project Amount
                        </th>
                        <th className="px-lg py-md text-label-md">
                          Valid Until
                        </th>
                        <th className="px-lg py-md text-label-md">Status</th>
                        <th className="px-lg py-md text-label-md text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-border">
                      {paginatedQuotations.map((q) => {
                        const validUntil = getValidUntil(q);
                        const validityStatus =
                          getQuotationValidityStatus(validUntil);
                        return (
                          <tr key={q.id} className="hover:bg-light-elevated/60">
                            <td className="px-lg py-md font-mono font-medium">
                              {q.quotationNumber}
                            </td>
                            <td className="px-lg py-md font-medium">
                              {q.clientName}
                            </td>
                            <td className="px-lg py-md tabular-nums whitespace-nowrap">
                              {formatDate(q.issuedDate)}
                            </td>
                            <td className="px-lg py-md">{q.shopName || "—"}</td>
                            <td className="px-lg py-md">
                              {q.salespersonName || "—"}
                            </td>
                            <td className="px-lg py-md text-right tabular-nums font-medium whitespace-nowrap">
                              {formatQuotationTotal(
                                q.projectAmount ?? q.quotedAmount,
                              )}
                            </td>
                            <td className="px-lg py-md tabular-nums whitespace-nowrap">
                              {formatDate(validUntil)}
                            </td>
                            <td className="px-lg py-md">
                              <Badge
                                variant={
                                  validityStatus === "Valid"
                                    ? "success"
                                    : "danger"
                                }
                              >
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
                                  onClick={() => {
                                    setSavedQuotationsOpen(false);
                                    loadQuotationForEdit(q);
                                  }}
                                  className="text-sales-text hover:underline font-label text-label-sm"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void downloadPdfById(
                                      q.id,
                                      q.quotationNumber,
                                    )
                                  }
                                  className="text-light-primary hover:underline font-label text-label-sm"
                                >
                                  PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </SerialNumberTable>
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
      </Modal>

      {/* Complete Corporate A4 Quotation View Modal */}
      <Modal
        open={Boolean(viewingQuotation)}
        onClose={() => setViewingQuotation(null)}
        title={
          viewingQuotation
            ? `Quotation #${viewingQuotation.quotationNumber}`
            : "Quotation Details"
        }
        maxWidth="max-w-3xl"
        footer={
          viewingQuotation && (
            <>
              <Button
                variant="secondary"
                onClick={() => setViewingQuotation(null)}
              >
                Close
              </Button>
              <Button
                variant="sales"
                icon="download"
                loading={pdfLoading}
                onClick={() =>
                  void downloadPdfById(
                    viewingQuotation.id,
                    viewingQuotation.quotationNumber,
                  )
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
            validUntil={getValidUntil(viewingQuotation)}
            shopName={viewingQuotation.shopName ?? ""}
            clientName={viewingQuotation.clientName}
            clientContact={viewingQuotation.clientContact}
            clientEmail={viewingQuotation.clientEmail ?? ""}
            clientAddress={viewingQuotation.clientAddress ?? ""}
            salespersonName={viewingQuotation.salespersonName ?? ""}
            salespersonPhone={viewingQuotation.salespersonPhone ?? ""}
            projectName={viewingQuotation.projectName ?? ""}
            projectTimeline={viewingQuotation.projectTimeline ?? ""}
            descriptionPoints={
              Array.isArray(viewingQuotation.descriptionPoints) &&
              viewingQuotation.descriptionPoints.length > 0
                ? viewingQuotation.descriptionPoints
                : [
                    {
                      description: viewingQuotation.projectDescription,
                      amount: Number(viewingQuotation.quotedAmount),
                    },
                  ]
            }
            amount={Number(
              viewingQuotation.projectAmount ?? viewingQuotation.quotedAmount,
            )}
            company={historicalCompanyDetails}
          />
        )}
      </Modal>
    </AppShell>
  );
}
