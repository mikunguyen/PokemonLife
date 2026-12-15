import type {
  SellerCategory,
  VerificationStatus,
  RequestVerificationCodeResponse,
  MySellerApplicationsResponse,
  SubmitSellerApplicationPayload,
  SellerApplication,
  SellerProfile,
  PublicSellerStorefront,
  AdminSellerApplicationsListResponse,
  AdminSellersListResponse,
  SellerProductsListResponse,
  SellerProductItem,
  SellerProductPayload,
  AdminModerationQueueResponse,
  SellerOrderForSeller,
  SellerOrdersListResponse,
  SellerUpdateOrderStatusPayload,
  CommissionRule,
  SellerDashboardResponse,
  SellerLedgerResponse,
  SellerPayoutsResponse,
  SellerPayout,
  SellerBalances,
  AdminReconciliationResponse,
  AdminPayoutsResponse,
  SellerReview,
  SellerPerformanceMetrics,
  ProductReportItem,
  SellerViolationItem
} from '../types/marketplace';
import type { Product } from '../types/product';

export class MarketplaceApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'MarketplaceApiError';
    this.status = status;
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const parsed = (await res.json()) as { message?: string; error?: string };
      if (parsed?.message) message = parsed.message;
      else if (parsed?.error) message = parsed.error;
    } catch {
      // Ignore parse error
    }
    if (res.status === 401) message = 'Vui lòng đăng nhập để thực hiện thao tác này.';
    throw new MarketplaceApiError(res.status, message);
  }

  return res.json() as Promise<T>;
}

export const marketplaceApi = {
  async getCategories(): Promise<SellerCategory[]> {
    return apiRequest<SellerCategory[]>('/api/marketplace/categories');
  },

  async getPublicStorefront(slug: string): Promise<PublicSellerStorefront> {
    return apiRequest<PublicSellerStorefront>(`/api/marketplace/sellers/${encodeURIComponent(slug)}`);
  },

  async getVerificationStatus(): Promise<VerificationStatus> {
    return apiRequest<VerificationStatus>('/api/seller-applications/verification-status');
  },

  async requestVerificationCode(channel: 'Email' | 'Phone', target: string): Promise<RequestVerificationCodeResponse> {
    return apiRequest<RequestVerificationCodeResponse>('/api/seller-applications/verification/request', {
      method: 'POST',
      body: JSON.stringify({ channel, target })
    });
  },

  async confirmVerificationCode(channel: 'Email' | 'Phone', target: string, code: string): Promise<{ message: string; verification: VerificationStatus }> {
    return apiRequest<{ message: string; verification: VerificationStatus }>('/api/seller-applications/verification/confirm', {
      method: 'POST',
      body: JSON.stringify({ channel, target, code })
    });
  },

  async getMyApplications(): Promise<MySellerApplicationsResponse> {
    return apiRequest<MySellerApplicationsResponse>('/api/seller-applications/my');
  },

  async submitApplication(payload: SubmitSellerApplicationPayload): Promise<{ application: SellerApplication; seller: SellerProfile | null }> {
    return apiRequest<{ application: SellerApplication; seller: SellerProfile | null }>('/api/seller-applications', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async resubmitApplication(id: number, payload: SubmitSellerApplicationPayload): Promise<SellerApplication> {
    return apiRequest<SellerApplication>(`/api/seller-applications/${id}/resubmit`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async getMySellerProfile(): Promise<SellerProfile> {
    return apiRequest<SellerProfile>('/api/seller/profile');
  },

  async updateMySellerProfile(payload: {
    shopName?: string;
    description?: string;
    pickupAddress?: string;
    primaryCategory?: string;
    avatarUrl?: string;
    bannerUrl?: string;
  }): Promise<SellerProfile> {
    return apiRequest<SellerProfile>('/api/seller/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async adminGetApplications(params?: {
    status?: string;
    riskLevel?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<AdminSellerApplicationsListResponse> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.riskLevel && params.riskLevel !== 'All') q.set('riskLevel', params.riskLevel);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<AdminSellerApplicationsListResponse>(`/api/admin/marketplace/sellers/applications?${q.toString()}`);
  },

  async adminGetApplicationDetail(id: number): Promise<SellerApplication> {
    return apiRequest<SellerApplication>(`/api/admin/marketplace/sellers/applications/${id}`);
  },

  async adminReviewApplication(
    id: number,
    decision: 'Approve' | 'Reject' | 'RequestMoreInfo',
    options?: { note?: string; rejectionReason?: string }
  ): Promise<{ application: SellerApplication; seller: SellerProfile | null }> {
    return apiRequest<{ application: SellerApplication; seller: SellerProfile | null }>(
      `/api/admin/marketplace/sellers/applications/${id}/review`,
      {
        method: 'POST',
        body: JSON.stringify({
          decision,
          note: options?.note || null,
          rejectionReason: options?.rejectionReason || null
        })
      }
    );
  },

  async adminGetSellers(params?: {
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<AdminSellersListResponse> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<AdminSellersListResponse>(`/api/admin/marketplace/sellers?${q.toString()}`);
  },

  async adminUpdateSellerStatus(
    id: number,
    status: 'Approved' | 'Suspended' | 'Banned',
    reason?: string
  ): Promise<SellerProfile> {
    return apiRequest<SellerProfile>(`/api/admin/marketplace/sellers/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, reason: reason || null })
    });
  },

  // Phase 2: Unified Catalog, Seller Storefront Products, Seller Products & Admin Moderation
  async getCatalogProducts(params?: {
    source?: string;
    category?: string;
    search?: string;
    sellerSlug?: string;
    section?: string;
    brand?: string;
    condition?: string;
    minPrice?: string;
    maxPrice?: string;
    inStockOnly?: boolean;
    sortBy?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    products: Product[];
    totalCount: number;
    officialCount: number;
    marketplaceCount: number;
    tradingCardCount?: number;
    merchandiseCount?: number;
    availableBrands?: string[];
    availableConditions?: string[];
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const q = new URLSearchParams();
    if (params?.source) q.set('source', params.source);
    if (params?.category && params.category !== 'All') q.set('category', params.category);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.sellerSlug?.trim()) q.set('sellerSlug', params.sellerSlug.trim());
    if (params?.section && params.section !== 'All') q.set('section', params.section);
    if (params?.brand && params.brand !== 'All') q.set('brand', params.brand);
    if (params?.condition && params.condition !== 'All') q.set('condition', params.condition);
    if (params?.minPrice && !Number.isNaN(Number(params.minPrice))) q.set('minPrice', params.minPrice);
    if (params?.maxPrice && !Number.isNaN(Number(params.maxPrice))) q.set('maxPrice', params.maxPrice);
    if (params?.inStockOnly) q.set('inStockOnly', 'true');
    if (params?.sortBy) q.set('sortBy', params.sortBy);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest(`/api/marketplace/products?${q.toString()}`);
  },

  async getPublicStorefrontProducts(
    slug: string,
    params?: { category?: string; search?: string; page?: number; pageSize?: number }
  ): Promise<{ products: Product[]; totalCount: number; page: number; pageSize: number; totalPages: number }> {
    const q = new URLSearchParams();
    if (params?.category && params.category !== 'All') q.set('category', params.category);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest(`/api/marketplace/sellers/${encodeURIComponent(slug)}/products?${q.toString()}`);
  },

  async sellerGetProducts(params?: {
    approvalStatus?: string;
    search?: string;
    category?: string;
    page?: number;
    pageSize?: number;
  }): Promise<SellerProductsListResponse> {
    const q = new URLSearchParams();
    if (params?.approvalStatus && params.approvalStatus !== 'All') q.set('approvalStatus', params.approvalStatus);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.category && params.category !== 'All') q.set('category', params.category);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<SellerProductsListResponse>(`/api/seller/products?${q.toString()}`);
  },

  async sellerCreateProduct(payload: SellerProductPayload): Promise<SellerProductItem> {
    return apiRequest<SellerProductItem>('/api/seller/products', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async sellerUpdateProduct(id: number, payload: SellerProductPayload): Promise<SellerProductItem> {
    return apiRequest<SellerProductItem>(`/api/seller/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async sellerUpdateInventory(id: number, stockQuantity: number, isInStock: boolean): Promise<Product> {
    return apiRequest<Product>(`/api/seller/products/${id}/inventory`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQuantity, isInStock })
    });
  },

  async sellerSubmitProductForReview(id: number): Promise<{ message: string; id: number; approvalStatus: string }> {
    return apiRequest(`/api/seller/products/${id}/submit`, { method: 'POST' });
  },

  async sellerDeleteProduct(id: number): Promise<{ message: string; id: number }> {
    return apiRequest(`/api/seller/products/${id}`, { method: 'DELETE' });
  },

  async adminGetModerationProducts(params?: {
    approvalStatus?: string;
    search?: string;
    sellerId?: number;
    page?: number;
    pageSize?: number;
  }): Promise<AdminModerationQueueResponse> {
    const q = new URLSearchParams();
    if (params?.approvalStatus) q.set('approvalStatus', params.approvalStatus);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.sellerId) q.set('sellerId', String(params.sellerId));
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<AdminModerationQueueResponse>(`/api/admin/marketplace/products/pending?${q.toString()}`);
  },

  async adminModerateProduct(
    id: number,
    decision: 'Approve' | 'Reject' | 'Suspend' | 'Reinstate',
    options?: { reason?: string; note?: string }
  ): Promise<SellerProductItem> {
    return apiRequest<SellerProductItem>(`/api/admin/marketplace/products/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        reason: options?.reason || null,
        note: options?.note || null
      })
    });
  },

  // Phase 3: Seller Order Fulfillment
  async sellerGetOrders(params?: {
    orderStatus?: string;
    paymentStatus?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<SellerOrdersListResponse> {
    const q = new URLSearchParams();
    if (params?.orderStatus && params.orderStatus !== 'All') q.set('orderStatus', params.orderStatus);
    if (params?.paymentStatus && params.paymentStatus !== 'All') q.set('paymentStatus', params.paymentStatus);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<SellerOrdersListResponse>(`/api/seller/orders?${q.toString()}`);
  },

  async sellerGetOrderDetail(sellerOrderId: number): Promise<SellerOrderForSeller> {
    return apiRequest<SellerOrderForSeller>(`/api/seller/orders/${sellerOrderId}`);
  },

  async sellerUpdateOrderStatus(
    sellerOrderId: number,
    payload: SellerUpdateOrderStatusPayload
  ): Promise<SellerOrderForSeller> {
    return apiRequest<SellerOrderForSeller>(`/api/seller/orders/${sellerOrderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({
        status: payload.status,
        reason: payload.reason || null,
        carrierName: payload.carrierName || null,
        trackingNumber: payload.trackingNumber || null,
        shippingNote: payload.shippingNote || null
      })
    });
  },

  // Phase 4: Seller Finance & Payouts
  async sellerGetDashboard(): Promise<SellerDashboardResponse> {
    return apiRequest<SellerDashboardResponse>('/api/seller/dashboard');
  },

  async sellerGetCommissionRules(): Promise<CommissionRule[]> {
    return apiRequest<CommissionRule[]>('/api/seller/commission-rules');
  },

  async sellerGetLedger(params?: { bucket?: string; entryType?: string; page?: number; pageSize?: number }): Promise<SellerLedgerResponse> {
    const q = new URLSearchParams();
    if (params?.bucket && params.bucket !== 'All') q.set('bucket', params.bucket);
    if (params?.entryType && params.entryType !== 'All') q.set('entryType', params.entryType);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<SellerLedgerResponse>(`/api/seller/ledger?${q.toString()}`);
  },

  async sellerGetPayouts(params?: { status?: string; page?: number; pageSize?: number }): Promise<SellerPayoutsResponse> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<SellerPayoutsResponse>(`/api/seller/payouts?${q.toString()}`);
  },

  async sellerCreatePayout(payload: {
    amount: number;
    payoutMethod?: string;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
    note?: string;
  }): Promise<{ payout: SellerPayout; balances: SellerBalances }> {
    return apiRequest('/api/seller/payouts', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // Phase 4: Admin Commission Rules, COD Reconciliation, Payouts & Adjustments
  async adminGetCommissionRules(): Promise<CommissionRule[]> {
    return apiRequest<CommissionRule[]>('/api/admin/marketplace/commission-rules');
  },

  async adminUpdateCommissionRule(
    id: number,
    payload: { commissionRatePercent: number; description?: string; isActive: boolean }
  ): Promise<CommissionRule> {
    return apiRequest<CommissionRule>(`/api/admin/marketplace/commission-rules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async adminGetReconciliationQueue(params?: { status?: string; search?: string; page?: number; pageSize?: number }): Promise<AdminReconciliationResponse> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<AdminReconciliationResponse>(`/api/admin/marketplace/reconciliation?${q.toString()}`);
  },

  async adminReconcileSellerOrder(sellerOrderId: number, note?: string): Promise<{ message: string }> {
    return apiRequest(`/api/admin/marketplace/reconciliation/${sellerOrderId}`, {
      method: 'POST',
      body: JSON.stringify({ note: note || null })
    });
  },

  async adminGetPayouts(params?: { status?: string; search?: string; page?: number; pageSize?: number }): Promise<AdminPayoutsResponse> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    return apiRequest<AdminPayoutsResponse>(`/api/admin/marketplace/payouts?${q.toString()}`);
  },

  async adminReviewPayout(
    id: number,
    payload: { decision: 'Approve' | 'MarkPaid' | 'Reject'; note?: string; rejectionReason?: string; transactionReference?: string }
  ): Promise<SellerPayout> {
    return apiRequest<SellerPayout>(`/api/admin/marketplace/payouts/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // Phase 5: Quality Control, Reviews, Product Reports, Performance & Violations
  async getProductReviews(productId: number, page = 1): Promise<{ reviews: SellerReview[]; averageRating: number; totalCount: number }> {
    return apiRequest(`/api/marketplace/products/${productId}/reviews?page=${page}&pageSize=15`);
  },

  async createVerifiedReview(payload: {
    orderId: number;
    sellerOrderId: number;
    productId: number;
    rating: number;
    title?: string;
    comment: string;
  }): Promise<SellerReview> {
    return apiRequest<SellerReview>('/api/marketplace/reviews', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async reportProduct(
    productId: number,
    payload: { reasonCategory: string; details: string; evidenceUrl?: string }
  ): Promise<ProductReportItem> {
    return apiRequest<ProductReportItem>(`/api/marketplace/products/${productId}/report`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async sellerGetReviews(page = 1): Promise<{ reviews: SellerReview[]; averageRating: number; totalCount: number }> {
    return apiRequest(`/api/seller/reviews?page=${page}&pageSize=30`);
  },

  async sellerReplyReview(reviewId: number, reply: string): Promise<SellerReview> {
    return apiRequest<SellerReview>(`/api/seller/reviews/${reviewId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ reply })
    });
  },

  async sellerGetPerformance(): Promise<SellerPerformanceMetrics> {
    return apiRequest<SellerPerformanceMetrics>('/api/seller/performance');
  },

  async sellerGetViolations(): Promise<SellerViolationItem[]> {
    return apiRequest<SellerViolationItem[]>('/api/seller/violations');
  },

  async sellerAppealViolation(violationId: number, appealNote: string, evidenceUrl?: string): Promise<SellerViolationItem> {
    return apiRequest<SellerViolationItem>(`/api/seller/violations/${violationId}/appeal`, {
      method: 'POST',
      body: JSON.stringify({ appealNote, evidenceUrl: evidenceUrl || null })
    });
  },

  async adminGetReports(params?: { status?: string; severity?: string; search?: string }): Promise<{
    reports: ProductReportItem[];
    summary: { total: number; open: number; underInvestigation: number; resolvedActionTaken: number; dismissed: number; criticalOpen: number };
  }> {
    const q = new URLSearchParams();
    if (params?.status && params.status !== 'All') q.set('status', params.status);
    if (params?.severity && params.severity !== 'All') q.set('severity', params.severity);
    if (params?.search?.trim()) q.set('search', params.search.trim());
    q.set('pageSize', '40');
    return apiRequest(`/api/admin/marketplace/reports?${q.toString()}`);
  },

  async adminReviewReport(
    reportId: number,
    payload: { action: 'Investigate' | 'Dismiss' | 'SuspendProduct' | 'SuspendProductAndSeller'; resolutionNote: string; suspendProductImmediately?: boolean }
  ): Promise<ProductReportItem> {
    return apiRequest<ProductReportItem>(`/api/admin/marketplace/reports/${reportId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async adminGetViolations(params?: { severity?: string; appealStatus?: string }): Promise<{
    violations: SellerViolationItem[];
    summary: { total: number; pendingAppeals: number; critical: number; suspensions: number };
  }> {
    const q = new URLSearchParams();
    if (params?.severity && params.severity !== 'All') q.set('severity', params.severity);
    if (params?.appealStatus && params.appealStatus !== 'All') q.set('appealStatus', params.appealStatus);
    q.set('pageSize', '40');
    return apiRequest(`/api/admin/marketplace/violations?${q.toString()}`);
  },

  async adminCreateViolation(payload: {
    sellerId: number;
    productId?: number;
    violationType: string;
    severity: 'Low' | 'Medium' | 'High' | 'Critical';
    description: string;
    evidenceUrl?: string;
    actionTaken: 'Warning' | 'Suspension' | 'PermanentBan';
  }): Promise<SellerViolationItem> {
    return apiRequest<SellerViolationItem>('/api/admin/marketplace/violations', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async adminReviewAppeal(
    violationId: number,
    decision: 'Approve' | 'Reject',
    resolutionNote: string
  ): Promise<SellerViolationItem> {
    return apiRequest<SellerViolationItem>(`/api/admin/marketplace/violations/${violationId}/appeal-review`, {
      method: 'POST',
      body: JSON.stringify({ decision, resolutionNote })
    });
  }
};
