import type {
  UserAddress,
  UserAddressUpsertPayload,
  VoucherItem,
  VoucherPreviewResponse,
  VoucherUpsertPayload
} from '../types/ecommerce';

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
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const ecommerceApi = {
  // Address Book
  async getAddresses(): Promise<UserAddress[]> {
    return apiRequest<UserAddress[]>('/api/account/addresses');
  },

  async createAddress(payload: UserAddressUpsertPayload): Promise<UserAddress> {
    return apiRequest<UserAddress>('/api/account/addresses', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateAddress(id: number, payload: UserAddressUpsertPayload): Promise<UserAddress> {
    return apiRequest<UserAddress>(`/api/account/addresses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async setDefaultAddress(id: number): Promise<UserAddress> {
    return apiRequest<UserAddress>(`/api/account/addresses/${id}/default`, {
      method: 'POST'
    });
  },

  async deleteAddress(id: number): Promise<{ message: string; id: number }> {
    return apiRequest<{ message: string; id: number }>(`/api/account/addresses/${id}`, {
      method: 'DELETE'
    });
  },

  // Product Gallery Images
  async addProductImage(productId: number, imageUrl: string, altText?: string, sortOrder?: number): Promise<{ id: number; imageUrl: string }> {
    return apiRequest<{ id: number; imageUrl: string }>(`/api/products/${productId}/images`, {
      method: 'POST',
      body: JSON.stringify({ imageUrl, altText: altText || null, sortOrder: sortOrder ?? 0 })
    });
  },

  // Vouchers
  async getAvailableVouchers(): Promise<VoucherItem[]> {
    return apiRequest<VoucherItem[]>('/api/vouchers/available');
  },

  async previewVoucher(voucherCode: string): Promise<VoucherPreviewResponse> {
    return apiRequest<VoucherPreviewResponse>('/api/vouchers/preview', {
      method: 'POST',
      body: JSON.stringify({ voucherCode })
    });
  },

  async adminGetVouchers(): Promise<VoucherItem[]> {
    return apiRequest<VoucherItem[]>('/api/admin/vouchers');
  },

  async adminCreateVoucher(payload: VoucherUpsertPayload): Promise<VoucherItem> {
    return apiRequest<VoucherItem>('/api/admin/vouchers', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async adminToggleVoucher(id: number): Promise<VoucherItem> {
    return apiRequest<VoucherItem>(`/api/admin/vouchers/${id}/toggle`, {
      method: 'PUT'
    });
  },

  async sellerGetVouchers(): Promise<VoucherItem[]> {
    return apiRequest<VoucherItem[]>('/api/seller/vouchers');
  },

  async sellerCreateVoucher(payload: VoucherUpsertPayload): Promise<VoucherItem> {
    return apiRequest<VoucherItem>('/api/seller/vouchers', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async sellerToggleVoucher(id: number): Promise<VoucherItem> {
    return apiRequest<VoucherItem>(`/api/seller/vouchers/${id}/toggle`, {
      method: 'PUT'
    });
  }
};
