export interface SellerCategory {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  displayOrder: number;
}

export interface VerificationStatus {
  email: string;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
  phoneNumber?: string | null;
  phoneVerified: boolean;
  phoneVerifiedAt?: string | null;
  accountCreatedAt: string;
}

export interface RequestVerificationCodeResponse {
  message: string;
  channel: string;
  targetMasked: string;
  expiresAt: string;
  devPreviewCode?: string | null;
}

export interface RiskFactor {
  code: string;
  label: string;
  scoreImpact: number;
  severity: 'Info' | 'Warning' | 'High' | string;
  detail: string;
}

export interface SellerDocument {
  id: number;
  documentType: string;
  documentLabel: string;
  referenceNumberMasked?: string | null;
  documentUrl?: string | null;
  verificationStatus: string;
  verifiedAt?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface SellerApplicationAudit {
  id: number;
  action: string;
  previousStatus?: string | null;
  newStatus: string;
  riskScoreSnapshot: number;
  riskLevelSnapshot: string;
  actorUserId?: number | null;
  actorUsername?: string | null;
  actorRole: string;
  note?: string | null;
  createdAt: string;
}

export type SellerApplicationStatus =
  | 'Submitted'
  | 'PendingReview'
  | 'NeedsMoreInfo'
  | 'EnhancedReviewHold'
  | 'Approved'
  | 'Rejected';

export type SellerStatus = 'Approved' | 'Suspended' | 'Banned';

export interface SellerApplication {
  id: number;
  userId: number;
  applicantUsername?: string | null;
  applicantEmail?: string | null;
  applicantEmailVerified: boolean;
  applicantPhoneVerified: boolean;
  shopName: string;
  shopSlug: string;
  businessType: 'Individual' | 'Studio' | 'RegisteredBusiness' | string;
  description: string;
  contactEmail: string;
  contactPhone: string;
  pickupAddress: string;
  primaryCategory: string;
  identityNumberMasked?: string | null;
  portfolioUrl?: string | null;
  taxCodeMasked?: string | null;
  status: SellerApplicationStatus | string;
  verificationStatus: string;
  riskScore: number;
  riskLevel: 'Low' | 'Medium' | 'High' | string;
  riskFactors: RiskFactor[];
  autoDecisionApplied: boolean;
  adminNote?: string | null;
  rejectionReason?: string | null;
  submittedAt: string;
  resubmittedAt?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  documents: SellerDocument[];
  audits: SellerApplicationAudit[];
}

export interface SellerProfile {
  id: number;
  userId: number;
  applicationId: number;
  shopName: string;
  slug: string;
  description: string;
  businessType: string;
  contactEmail: string;
  contactPhone: string;
  pickupAddress: string;
  primaryCategory: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  status: SellerStatus | string;
  verificationBadge: boolean;
  approvedAt: string;
  suspendedAt?: string | null;
  suspensionReason?: string | null;
  violationCount: number;
}

export interface PublicSellerStorefront {
  id: number;
  shopName: string;
  slug: string;
  description: string;
  businessType: string;
  primaryCategory: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  verificationBadge: boolean;
  status: string;
  approvedAt: string;
  activeProductCount: number;
}

export interface RiskScoringConfigSummary {
  autoApproveLowRisk: boolean;
  lowRiskMaxScore: number;
  mediumRiskMaxScore: number;
  minimumAccountAgeHoursForAutoApprove: number;
}

export interface MySellerApplicationsResponse {
  verification: VerificationStatus;
  riskConfig: RiskScoringConfigSummary;
  seller: SellerProfile | null;
  applications: SellerApplication[];
}

export interface SubmitSellerDocumentInput {
  documentType: string;
  documentLabel: string;
  referenceNumber?: string;
  documentUrl?: string;
}

export interface SubmitSellerApplicationPayload {
  shopName: string;
  businessType: 'Individual' | 'Studio' | 'RegisteredBusiness';
  description: string;
  contactEmail: string;
  contactPhone: string;
  pickupAddress: string;
  primaryCategory: string;
  identityNumber?: string;
  portfolioUrl?: string;
  taxCode?: string;
  documents: SubmitSellerDocumentInput[];
}

export interface AdminSellerApplicationsListResponse {
  applications: SellerApplication[];
  summary: {
    total: number;
    pendingReview: number;
    enhancedHold: number;
    needsMoreInfo: number;
    approved: number;
    rejected: number;
  };
  riskConfig: RiskScoringConfigSummary;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminSellersListResponse {
  sellers: SellerProfile[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Phase 2: Marketplace Catalog, Seller Products & Moderation
export interface ProductModerationLog {
  id: number;
  productId: number;
  action: string;
  previousStatus?: string | null;
  newStatus: string;
  actorUserId?: number | null;
  actorUsername?: string | null;
  actorRole: string;
  reason?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface SellerProductItem {
  id: number;
  title: string;
  name: string;
  slug: string;
  category: string;
  productType: string;
  price: number;
  originalPrice?: number | null;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  stockCount: number;
  image: string;
  imageUrl: string;
  description: string;
  material?: string | null;
  dimensions?: string | null;
  availableSizes?: string | null;
  availableModels?: string | null;
  featuredPokemon?: string | null;
  pokemonDexNumber?: string | null;
  sellerId?: number | null;
  productSource: string;
  approvalStatus: 'Draft' | 'Pending' | 'Approved' | 'Rejected' | 'Suspended' | string;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  seller?: {
    id: number;
    shopName: string;
    slug: string;
    verificationBadge: boolean;
    status: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  moderationHistory: ProductModerationLog[];
}

export interface SellerProductPayload {
  name: string;
  category: string;
  productType: string;
  price: number;
  originalPrice?: number | null;
  stockQuantity: number;
  imageUrl: string;
  description: string;
  material?: string;
  dimensions?: string;
  availableSizes?: string;
  availableModels?: string;
  featuredPokemon?: string;
  pokemonDexNumber?: string;
  submitForReview: boolean;
}

export interface SellerProductsListResponse {
  products: SellerProductItem[];
  summary: {
    total: number;
    draft: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminModerationQueueResponse {
  products: SellerProductItem[];
  summary: {
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
    total: number;
  };
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Phase 3: Seller Order Fulfillment
export interface SellerOrderItemDto {
  id: number;
  sellerOrderId?: number | null;
  productId: number | null;
  sellerId?: number | null;
  sellerNameSnapshot?: string;
  productSourceSnapshot?: string;
  variantSnapshot?: string | null;
  productName: string;
  productImage: string | null;
  unitPrice: number;
  quantity: number;
  selectedSize: string | null;
  lineTotal: number;
}

export interface SellerOrderForSeller {
  id: number;
  sellerOrderCode: string;
  orderId: number;
  parentOrderCode: string;
  parentOrderStatus: string;
  recipientName: string;
  phoneNumber: string;
  shippingAddress: string;
  customerNote?: string | null;
  paymentMethod: string;
  orderStatus: 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled' | string;
  paymentStatus: 'Pending' | 'Paid' | 'Refunded' | string;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  currency: string;
  carrierName?: string | null;
  trackingNumber?: string | null;
  shippingNote?: string | null;
  confirmedAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  cancelledBy?: string | null;
  cancellationReason?: string | null;
  paidAt?: string | null;
  refundedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: SellerOrderItemDto[];
}

export interface SellerOrdersListResponse {
  orders: SellerOrderForSeller[];
  summary: {
    total: number;
    pending: number;
    confirmed: number;
    shipped: number;
    delivered: number;
    cancelled: number;
  };
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SellerUpdateOrderStatusPayload {
  status: 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';
  reason?: string;
  carrierName?: string;
  trackingNumber?: string;
  shippingNote?: string;
}

// Phase 4: Commission Rules, Seller Ledger, COD Reconciliation & Payouts
export interface CommissionRule {
  id: number;
  categoryName: string;
  categorySlug: string;
  commissionRatePercent: number;
  description?: string | null;
  isActive: boolean;
  updatedAt: string;
}

export interface SellerBalances {
  pendingBalance: number;
  availableBalance: number;
  pendingPayoutAmount: number;
  totalPaidOut: number;
  totalGrossSales: number;
  totalCommission: number;
  totalRefunds: number;
  totalAdjustments: number;
  currency: string;
}

export interface SellerLedgerEntry {
  id: number;
  ledgerCode: string;
  sellerId: number;
  sellerOrderId?: number | null;
  payoutId?: number | null;
  entryType: string;
  balanceBucket: 'Pending' | 'Available' | string;
  grossAmount: number;
  commissionAmount: number;
  amount: number;
  currency: string;
  description: string;
  referenceCode?: string | null;
  createdByRole: string;
  createdAt: string;
}

export interface SellerPayout {
  id: number;
  payoutCode: string;
  sellerId: number;
  sellerShopName?: string | null;
  sellerSlug?: string | null;
  amount: number;
  currency: string;
  status: 'Pending' | 'Approved' | 'Paid' | 'Rejected' | string;
  payoutMethod: string;
  bankName: string;
  accountNumberMasked: string;
  accountHolderName: string;
  sellerNote?: string | null;
  adminNote?: string | null;
  rejectionReason?: string | null;
  transactionReference?: string | null;
  requestedAt: string;
  reviewedAt?: string | null;
  paidAt?: string | null;
  updatedAt: string;
}

export interface SellerDashboardResponse {
  seller: { id: number; shopName: string; slug: string; status: string; primaryCategory: string };
  productsSummary: { total: number; approved: number; pending: number; rejected: number };
  ordersSummary: {
    total: number;
    pending: number;
    confirmed: number;
    shipped: number;
    delivered: number;
    cancelled: number;
    awaitingReconciliation: number;
  };
  balances: SellerBalances;
  recentLedger: SellerLedgerEntry[];
}

export interface SellerLedgerResponse {
  entries: SellerLedgerEntry[];
  balances: SellerBalances;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SellerPayoutsResponse {
  payouts: SellerPayout[];
  balances: SellerBalances;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ReconciliationSellerOrder {
  id: number;
  sellerOrderCode: string;
  orderId: number;
  parentOrderCode: string;
  sellerId: number;
  sellerNameSnapshot: string;
  sellerSlugSnapshot?: string | null;
  orderStatus: string;
  paymentStatus: string;
  reconciliationStatus: string;
  subtotal: number;
  shippingFee: number;
  commissionAmount: number;
  netSellerAmount: number;
  currency: string;
  deliveredAt?: string | null;
  paidAt?: string | null;
  reconciledAt?: string | null;
  reconciliationNote?: string | null;
  canReconcile: boolean;
  createdAt: string;
}

export interface AdminReconciliationResponse {
  orders: ReconciliationSellerOrder[];
  summary: {
    totalMarketplaceOrders: number;
    eligibleCount: number;
    eligibleNetAmount: number;
    awaitingDeliveryOrCodCount: number;
    reconciledCount: number;
    reconciledNetAmount: number;
    refundedCount: number;
  };
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminPayoutsResponse {
  payouts: SellerPayout[];
  summary: {
    total: number;
    pending: number;
    approved: number;
    paid: number;
    rejected: number;
    pendingAmount: number;
    paidAmount: number;
  };
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Phase 5: Quality Control, Reviews, Product Reports, Performance & Violations
export interface SellerReview {
  id: number;
  orderId: number;
  sellerOrderId: number;
  productId: number;
  productName?: string | null;
  sellerId?: number | null;
  sellerShopName?: string | null;
  userId: number;
  reviewerUsername: string;
  rating: number;
  title?: string | null;
  comment: string;
  sellerReply?: string | null;
  sellerRepliedAt?: string | null;
  createdAt: string;
}

export interface SellerPerformanceMetrics {
  sellerId: number;
  shopName: string;
  sellerStatus: string;
  averageRating: number;
  totalReviews: number;
  performanceScore: number;
  healthStanding: 'Healthy' | 'InsufficientData' | 'Watchlist' | 'AtRisk' | string;
  totalOrders: number;
  deliveredOrders: number;
  shippedOrders: number;
  onTimeShippedOrders: number;
  onTimeShippingRate: number;
  sellerCancelledOrders: number;
  sellerCancellationRate: number;
  totalReports: number;
  confirmedComplaints: number;
  complaintRate: number;
  activeViolations: number;
  thresholds: {
    autoSuspendOnLowOrders: boolean;
    minimumOrdersBeforeWatchlist: number;
    watchlistScoreThreshold: number;
    atRiskScoreThreshold: number;
    onTimeShippingTargetHours: number;
  };
}

export interface ProductReportItem {
  id: number;
  reportCode: string;
  productId: number;
  productName?: string | null;
  productApprovalStatus?: string | null;
  sellerId?: number | null;
  sellerShopName?: string | null;
  sellerStatus?: string | null;
  reporterUserId: number;
  reporterUsername?: string | null;
  reasonCategory: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical' | string;
  details: string;
  evidenceUrl?: string | null;
  status: 'Open' | 'UnderInvestigation' | 'ResolvedActionTaken' | 'Dismissed' | string;
  resolutionNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface SellerViolationItem {
  id: number;
  sellerId: number;
  sellerShopName?: string | null;
  sellerStatus?: string | null;
  productId?: number | null;
  productName?: string | null;
  reportId?: number | null;
  violationType: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical' | string;
  description: string;
  evidenceUrl?: string | null;
  actionTaken: 'Warning' | 'Suspension' | 'PermanentBan' | 'Dismissed' | string;
  appealStatus: 'None' | 'Pending' | 'Approved' | 'Rejected' | string;
  appealNote?: string | null;
  appealSubmittedAt?: string | null;
  appealResolutionNote?: string | null;
  appealReviewedAt?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}
