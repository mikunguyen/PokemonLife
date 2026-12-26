export interface UserAddress {
  id: number;
  label: string;
  recipientName: string;
  phoneNumber: string;
  shippingAddress: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserAddressUpsertPayload {
  label: string;
  recipientName: string;
  phoneNumber: string;
  shippingAddress: string;
  isDefault: boolean;
}

export interface VoucherItem {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  scopeType: 'All' | 'Official' | 'Marketplace' | string;
  sellerId?: number | null;
  sellerName?: string | null;
  discountType: 'Percent' | 'FixedAmount' | string;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderSubtotal: number;
  usageLimit?: number | null;
  usedCount: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface VoucherPreviewResponse {
  valid: boolean;
  voucher: VoucherItem;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  finalTotal: number;
  groupDiscounts: Record<string, number>;
}

export interface VoucherUpsertPayload {
  code: string;
  title: string;
  description?: string | null;
  scopeType?: 'All' | 'Official' | 'Marketplace';
  discountType: 'Percent' | 'FixedAmount';
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderSubtotal: number;
  usageLimit?: number | null;
  expiresAt?: string | null;
  isActive?: boolean;
}
