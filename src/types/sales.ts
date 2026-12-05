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
  'Completed',
  'Lost',
  'Already Exists',
] as const;

export const SALES_HISTORY_OUTCOME_STATUSES = ['Completed', 'Lost'] as const;

export type SalesPersonType = 'SALES_MANAGER' | 'SALES_EXECUTIVE' | 'OTHER';

export interface ShopItem {
  id: string;
  shopName: string;
  projectName: string;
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

export interface QuotationItem {
  id: string;
  quotationNumber: string;
  shopId: string | null;
  clientName: string;
  clientContact: string;
  projectDescription: string;
  quotedAmount: string;
  items?: QuotationLineItem[] | null;
  workingDays: number;
  validityDays: number;
  issuedDate: string;
  createdAt: string;
  updatedAt: string;
}
