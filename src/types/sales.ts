export const SHOP_STATUSES = [
  'Not Discussed',
  'Discussed',
  'Open',
  'In Future',
  'Not Interested',
  'On Development',
  'Completed',
  'Lost',
  'Closed',
  'Already Exists',
  'Cancelled',
] as const;

export type ShopStatus = (typeof SHOP_STATUSES)[number];

export const ACTIVE_SHOP_FILTER_STATUSES = [
  'Not Discussed',
  'Discussed',
  'Open',
  'In Future',
  'Not Interested',
  'On Development',
  'Already Exists',
] as const;

export const SHOP_EDIT_STATUSES = [
  'Not Discussed',
  'Discussed',
  'Open',
  'In Future',
  'Not Interested',
  'On Development',
  'Lost',
  'Already Exists',
  'Cancelled',
] as const;

export const SALES_HISTORY_OUTCOME_STATUSES = ['Completed', 'Lost', 'Cancelled'] as const;

export type SalesPersonType = 'SALES_MANAGER' | 'SALES_EXECUTIVE' | 'OTHER';

export interface ShopItem {
  id: string;
  shopName: string;
  projectName: string;
  // PostgreSQL numeric values may be serialized as decimal strings by Drizzle.
  extraProjectAmount?: number | string;
  spokenTo: string;
  contactNumber: string;
  address: string;
  status: ShopStatus;
  followUpRequired: boolean;
  followUpDate: string | null;
  lastEnquiredDate: string | null;
  clientRemark: string;
  salesPersonType: SalesPersonType;
  salesPersonEmployeeId: string | null;
  salesPersonName: string | null;
  salesPersonLabel?: string;
  projectStatus?: string;
  projectTotalAmount?: number;
  projectPaidAmount?: number;
  projectUnpaidAmount?: number;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentOverviewRow {
  executiveId: string;
  executiveName: string;
  territory: string;
  totalAssigned: number;
  visitedShops: number;
  pendingShops: number;
  carriedOverShops: number;
}

export interface DailyAssignmentItem {
  id: string;
  shopId: string;
  shopName: string;
  projectName: string;
  spokenTo: string;
  contactNumber: string;
  address: string;
  shopStatus: ShopStatus;
  executiveId: string;
  executiveName: string;
  assignedDate: string;
  originalAssignedDate: string;
  status: 'Pending' | 'Visited' | 'Carried Over';
  isCarriedOver: boolean;
  visitedAt: string | null;
  visitRemark: string | null;
  statusUpdatedTo: ShopStatus | null;
}

export interface ExecutiveAddedShopItem {
  id: string;
  shopName: string;
  projectName: string;
  spokenTo: string;
  contactNumber: string;
  address: string;
  initialRemark: string;
  addedBy: string;
  addedByName: string;
  addedDate: string;
  reviewStatus:
    | 'Pending'
    | 'Move to main list'
    | 'On Development'
    | 'Completed'
    | 'Already in my list';
  reviewedAt: string | null;
  linkedShopId: string | null;
}

export interface QuotationLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface QuotationDescriptionPoint {
  description: string;
  amount?: number | null;
}

export interface CompanyDetails {
  id?: number;
  versionId?: string | null;
  companyName: string;
  companyEmail: string;
  companyAddress: string;
  companyPhone: string;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  upiQrDataUrl: string | null;
  upiId?: string | null;
  updatedAt?: string | null;
}

export interface QuotationItem {
  id: string;
  quotationNumber: string;
  shopId: string | null;
  shopName?: string | null;
  clientName: string;
  clientContact: string;
  clientEmail?: string | null;
  clientAddress?: string | null;
  salespersonName?: string | null;
  salespersonPhone?: string | null;
  projectName?: string | null;
  projectAmount?: string | number;
  projectTimeline?: string | null;
  companyDetailsVersionId?: string | null;
  projectDescription: string;
  descriptionPoints?: QuotationDescriptionPoint[] | null;
  quotedAmount: string;
  items?: QuotationLineItem[] | null;
  workingDays: number;
  validityDays: number;
  issuedDate: string;
  validUntil: string;
  createdAt: string;
  updatedAt: string;
}
