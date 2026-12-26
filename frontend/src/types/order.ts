// ============================================================================
// TypeScript Definitions for Admin Order Management (Backend API Matching)
// ============================================================================

import type { CustomCardDesignSnapshot } from './customCard';

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';
export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded';
export type PaymentMethod = 'COD' | 'VNPAY' | 'MOMO' | 'STRIPE';

export interface PaymentMethodInfo {
  code: PaymentMethod;
  name: string;
  description: string;
  isOnline: boolean;
  isSandbox: boolean;
  badge: string;
}

export interface PaymentTransactionDto {
  id: number;
  transactionCode: string;
  orderId: number;
  orderCode?: string | null;
  provider: 'VNPAY' | 'MOMO' | 'STRIPE' | string;
  amount: number;
  currency: string;
  status: 'Pending' | 'Succeeded' | 'Failed' | 'Cancelled' | 'Refunded' | string;
  providerReference?: string | null;
  bankCode?: string | null;
  cardLast4?: string | null;
  failureReason?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface AdminUserSummary {
  id: number;
  username: string;
  email: string;
}

export interface OrderItemSnapshot {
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
  customCardId?: number | null;
  customFinish?: string | null;
  customDesignSnapshot?: CustomCardDesignSnapshot | null;
}

export interface SellerOrderSummary {
  id: number;
  sellerOrderCode: string;
  orderId: number;
  sellerId: number | null;
  sourceType: 'Official' | 'Marketplace' | string;
  sellerNameSnapshot: string;
  sellerSlugSnapshot?: string | null;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  voucherCode?: string | null;
  discountAmount?: number;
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
  items: OrderItemSnapshot[];
}

export interface AdminOrderListItem {
  id: number;
  orderCode: string;
  userId: number;
  user: AdminUserSummary | null;
  recipientName: string;
  phoneNumber: string;
  shippingAddress: string;
  note: string | null;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotal: number;
  voucherCode?: string | null;
  discountAmount?: number;
  shippingFee: number;
  totalAmount: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  sellerOrderCount?: number;
  cancelledSubOrderCount?: number;
}

export interface AdminOrderDetail extends AdminOrderListItem {
  idempotencyKey: string | null;
  items: OrderItemSnapshot[];
  sellerOrders?: SellerOrderSummary[];
}

export interface AdminOrderListResponse {
  orders: AdminOrderListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminCurrencyRevenue {
  currency: string;
  grossRevenue: number;
  refundedAmount: number;
  netRevenue: number;
  paidOrderCount: number;
  refundedOrderCount: number;
}

export interface DashboardTimeWindow {
  timezone: string;
  todayStartUtc: string;
  monthStartUtc: string;
  calculatedAtUtc: string;
}

export interface AdminOrderDashboard {
  totalOrders: number;
  orderStatusCounts: Record<string, number>;
  paymentStatusCounts: Record<string, number>;
  revenuesByCurrency: Record<string, AdminCurrencyRevenue>;
  ordersToday: number;
  ordersThisMonth: number;
  timeWindow: DashboardTimeWindow;
}

export interface AdminOrderFilters {
  page?: number;
  pageSize?: number;
  orderCode?: string;
  recipientName?: string;
  phoneNumber?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: 'newest' | 'oldest';
}

export interface UpdateOrderStatusPayload {
  status: OrderStatus;
  reason?: string;
}

export interface UpdatePaymentStatusPayload {
  paymentStatus: 'Paid' | 'Refunded';
}

// ============================================================================
// User Shopping Cart, Checkout & My Orders Types (Matching CartDtos & OrderDtos)
// ============================================================================

export interface CartItemDetail {
  id: number;
  productId: number;
  sellerId?: number | null;
  productSource?: 'Official' | 'Marketplace' | string;
  sellerName?: string;
  sellerSlug?: string | null;
  title: string;
  image: string;
  category: string;
  price: number;
  quantity: number;
  selectedSize: string | null;
  sizeKey: string;
  itemTotal: number;
  availableStock: number;
  isStockSufficient: boolean;
  isAvailable: boolean;
  customCardId?: number | null;
  customFinish?: string | null;
  customDesignSnapshot?: CustomCardDesignSnapshot | null;
}

export interface CartSellerGroup {
  sellerId: number | null;
  sourceType: 'Official' | 'Marketplace' | string;
  sellerName: string;
  sellerSlug?: string | null;
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  isFreeShippingUnlocked: boolean;
  amountNeededForFreeShipping: number;
  totalAmount: number;
  items: CartItemDetail[];
}

export interface CartResponse {
  items: CartItemDetail[];
  sellerGroups?: CartSellerGroup[];
  totalItemCount: number;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold: number;
  isFreeShippingUnlocked: boolean;
  amountNeededForFreeShipping: number;
  totalAmount: number;
  canCheckout: boolean;
  currency: string;
}

export interface CheckoutRequestPayload {
  recipientName: string;
  phoneNumber: string;
  shippingAddress: string;
  note?: string | null;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
  voucherCode?: string | null;
}

export interface UserOrderResponse {
  id: number;
  orderCode: string;
  userId: number;
  recipientName: string;
  phoneNumber: string;
  shippingAddress: string;
  note: string | null;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotal: number;
  voucherCode?: string | null;
  discountAmount?: number;
  shippingFee: number;
  totalAmount: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  items: OrderItemSnapshot[];
  sellerOrders?: SellerOrderSummary[];
  latestPaymentTransaction?: PaymentTransactionDto | null;
}

export interface MyOrdersResponse {
  orders: UserOrderResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

