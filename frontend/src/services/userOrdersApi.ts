import type {
  CartResponse,
  CheckoutRequestPayload,
  UserOrderResponse,
  MyOrdersResponse,
  PaymentMethodInfo,
  PaymentTransactionDto
} from '../types/order';

export class UserApiError extends Error {
  status: number;
  data?: Record<string, unknown> | null;

  constructor(status: number, message: string, data?: Record<string, unknown> | null) {
    super(message);
    this.name = 'UserApiError';
    this.status = status;
    this.data = data;
  }
}

export function getUserErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi không xác định.'): string {
  if (err instanceof Error) return err.message;
  return fallback;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<{ data: T; headers: Headers }> {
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
    let data: Record<string, unknown> | null = null;

    try {
      const parsed = (await res.json()) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        data = parsed;
        if (typeof parsed.message === 'string' && parsed.message) {
          message = parsed.message;
        } else if (typeof parsed.error === 'string' && parsed.error) {
          message = parsed.error;
        } else if (typeof parsed.detail === 'string' && parsed.detail) {
          message = parsed.detail;
        }
      }
    } catch {
      // Non-JSON response fallback
    }

    if (res.status === 401) {
      message = 'Vui lòng đăng nhập để sử dụng giỏ hàng và đặt hàng.';
    } else if (res.status === 403) {
      message = 'Bạn không có quyền truy cập tài nguyên này.';
    }

    throw new UserApiError(res.status, message, data);
  }

  const json = (await res.json()) as T;
  return { data: json, headers: res.headers };
}

export const userCartApi = {
  async getCart(): Promise<CartResponse> {
    const { data } = await apiRequest<CartResponse>('/api/cart', { method: 'GET' });
    return data;
  },

  async addToCart(
    productId: number,
    quantity: number = 1,
    selectedSize?: string,
    customOptions?: { customCardId?: number; customFinish?: string }
  ): Promise<void> {
    await apiRequest<{ message: string }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({
        productId,
        quantity,
        selectedSize: selectedSize || null,
        customCardId: customOptions?.customCardId ?? null,
        customFinish: customOptions?.customFinish ?? null
      })
    });
  },

  async updateCartItem(cartItemId: number, quantity: number): Promise<void> {
    await apiRequest<{ message: string }>(`/api/cart/items/${cartItemId}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity })
    });
  },

  async removeCartItem(cartItemId: number): Promise<void> {
    await apiRequest<{ message: string }>(`/api/cart/items/${cartItemId}`, {
      method: 'DELETE'
    });
  },

  async clearCart(): Promise<void> {
    await apiRequest<{ message: string }>('/api/cart', {
      method: 'DELETE'
    });
  }
};

export const userOrdersApi = {
  async checkout(payload: CheckoutRequestPayload): Promise<{ order: UserOrderResponse; isReplay: boolean }> {
    const { data, headers } = await apiRequest<UserOrderResponse>('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const isReplay = headers.get('x-idempotency-replay') === 'true';
    return { order: data, isReplay };
  },

  async getMyOrders(page: number = 1, pageSize: number = 10, status?: string): Promise<MyOrdersResponse> {
    const params = new URLSearchParams();
    params.set('page', page.toString());
    params.set('pageSize', pageSize.toString());
    if (status && status !== 'All') {
      params.set('status', status);
    }
    const { data } = await apiRequest<MyOrdersResponse>(`/api/orders/my?${params.toString()}`, {
      method: 'GET'
    });
    return data;
  },

  async getOrderDetail(id: number): Promise<UserOrderResponse> {
    const { data } = await apiRequest<UserOrderResponse>(`/api/orders/${id}`, {
      method: 'GET'
    });
    return data;
  },

  async cancelOrder(id: number, reason?: string): Promise<{
    message: string;
    orderId: number;
    orderStatus: string;
    cancelledAt: string;
  }> {
    const { data } = await apiRequest<{
      message: string;
      orderId: number;
      orderStatus: string;
      cancelledAt: string;
    }>(`/api/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason?.trim() || null })
    });
    return data;
  },

  async cancelSellerOrder(orderId: number, sellerOrderId: number, reason?: string): Promise<{
    message: string;
    order: UserOrderResponse;
  }> {
    const { data } = await apiRequest<{
      message: string;
      order: UserOrderResponse;
    }>(`/api/orders/${orderId}/seller-orders/${sellerOrderId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason?.trim() || null })
    });
    return data;
  },

  async getPaymentMethods(): Promise<PaymentMethodInfo[]> {
    const { data } = await apiRequest<PaymentMethodInfo[]>('/api/payments/methods', { method: 'GET' });
    return data;
  },

  async createOrGetOrderPaymentSession(orderId: number, provider?: string): Promise<PaymentTransactionDto> {
    const { data } = await apiRequest<PaymentTransactionDto>(`/api/payments/orders/${orderId}/session`, {
      method: 'POST',
      body: JSON.stringify({ provider: provider || null })
    });
    return data;
  },

  async completeSandboxPayment(payload: {
    transactionCode: string;
    outcome: 'Succeeded' | 'Failed' | 'Cancelled';
    bankCode?: string;
    cardLast4?: string;
    failureReason?: string;
  }): Promise<{
    message: string;
    transaction: PaymentTransactionDto;
    orderPaymentStatus: string;
  }> {
    const { data } = await apiRequest<{
      message: string;
      transaction: PaymentTransactionDto;
      orderPaymentStatus: string;
    }>('/api/payments/sandbox/complete', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data;
  }
};

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `chk_${crypto.randomUUID()}`;
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}
