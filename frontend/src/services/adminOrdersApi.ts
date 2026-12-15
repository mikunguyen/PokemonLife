import type {
  AdminOrderFilters,
  AdminOrderListResponse,
  AdminOrderDetail,
  AdminOrderDashboard,
  UpdateOrderStatusPayload,
  UpdatePaymentStatusPayload,
  OrderStatus,
  PaymentStatus
} from '../types/order';

const BASE_URL = '/api/admin/orders';

export class AdminApiError extends Error {
  status: number;
  data?: Record<string, unknown> | null;

  constructor(status: number, message: string, data?: Record<string, unknown> | null) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.data = data;
  }
}

export function getAdminErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi không xác định.'): string {
  if (err instanceof Error) return err.message;
  return fallback;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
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
    let message = `Request failed with status ${res.status}`;
    let data: Record<string, unknown> | null = null;

    try {
      const parsed = (await res.json()) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        data = parsed;
        if (typeof parsed.error === 'string' && parsed.error) {
          message = parsed.error;
        } else if (typeof parsed.message === 'string' && parsed.message) {
          message = parsed.message;
        }
      }
    } catch {
      // Fallback if not JSON
    }

    if (res.status === 401) {
      message = 'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập với tài khoản Admin.';
    } else if (res.status === 403) {
      message = 'Bạn không có quyền truy cập (yêu cầu quyền Admin).';
    } else if (res.status === 404 && !(data && typeof data.error === 'string')) {
      message = 'Không tìm thấy đơn hàng yêu cầu.';
    } else if (res.status === 409 && !(data && typeof data.error === 'string')) {
      message = 'Dữ liệu đơn hàng đã bị thay đổi đồng thời bởi thao tác khác. Vui lòng tải lại trang.';
    }

    throw new AdminApiError(res.status, message, data);
  }

  return res.json() as Promise<T>;
}

export const adminOrdersApi = {
  /**
   * Lấy danh sách đơn hàng cho Admin với tìm kiếm, lọc và phân trang
   */
  async getOrders(filters: AdminOrderFilters = {}): Promise<AdminOrderListResponse> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', filters.page.toString());
    if (filters.pageSize) params.set('pageSize', filters.pageSize.toString());
    if (filters.orderCode?.trim()) params.set('orderCode', filters.orderCode.trim());
    if (filters.recipientName?.trim()) params.set('recipientName', filters.recipientName.trim());
    if (filters.phoneNumber?.trim()) params.set('phoneNumber', filters.phoneNumber.trim());
    if (filters.orderStatus?.trim() && filters.orderStatus !== 'All') params.set('orderStatus', filters.orderStatus.trim());
    if (filters.paymentStatus?.trim() && filters.paymentStatus !== 'All') params.set('paymentStatus', filters.paymentStatus.trim());
    if (filters.paymentMethod?.trim() && filters.paymentMethod !== 'All') params.set('paymentMethod', filters.paymentMethod.trim());
    if (filters.fromDate?.trim()) params.set('fromDate', filters.fromDate.trim());
    if (filters.toDate?.trim()) params.set('toDate', filters.toDate.trim());
    if (filters.sortBy) params.set('sortBy', filters.sortBy);

    const qs = params.toString();
    const url = qs ? `${BASE_URL}?${qs}` : BASE_URL;
    return request<AdminOrderListResponse>(url, { method: 'GET' });
  },

  /**
   * Lấy chi tiết đơn hàng (kèm OrderItems snapshot và thông tin tài khoản)
   */
  async getOrderDetail(id: number): Promise<AdminOrderDetail> {
    return request<AdminOrderDetail>(`${BASE_URL}/${id}`, { method: 'GET' });
  },

  /**
   * Cập nhật trạng thái đơn hàng (State Machine + hoàn kho khi Cancel)
   */
  async updateOrderStatus(id: number, payload: UpdateOrderStatusPayload): Promise<AdminOrderDetail> {
    return request<AdminOrderDetail>(`${BASE_URL}/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async updateSellerOrderStatus(
    orderId: number,
    sellerOrderId: number,
    payload: UpdateOrderStatusPayload & { carrierName?: string; trackingNumber?: string; shippingNote?: string }
  ): Promise<AdminOrderDetail> {
    return request<AdminOrderDetail>(`${BASE_URL}/${orderId}/seller-orders/${sellerOrderId}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  /**
   * Quản lý trạng thái thanh toán COD (Pending -> Paid -> Refunded)
   */
  async updatePaymentStatus(id: number, payload: UpdatePaymentStatusPayload): Promise<AdminOrderDetail> {
    return request<AdminOrderDetail>(`${BASE_URL}/${id}/payment-status`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  /**
   * Lấy dữ liệu Dashboard thống kê đơn hàng và doanh thu theo tiền tệ
   */
  async getDashboard(): Promise<AdminOrderDashboard> {
    return request<AdminOrderDashboard>(`${BASE_URL}/dashboard`, { method: 'GET' });
  }
};

/**
 * Định dạng thời gian sang múi giờ Việt Nam (UTC+7)
 */
export function formatVnDateTime(isoStr?: string | null): string {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(d) + ' (UTC+7)';
  } catch {
    return isoStr;
  }
}

/**
 * Định dạng tiền tệ theo Currency chuẩn
 */
export function formatMoney(amount: number, currency: string = 'USD'): string {
  if (typeof amount !== 'number' || isNaN(amount)) return '0.00';
  const cur = currency.toUpperCase();
  if (cur === 'VND') {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  }
  if (cur === 'USD') {
    const sign = amount < 0 ? '-' : '';
    return `${sign}$${Math.abs(amount).toFixed(2)}`;
  }
  return `${amount.toFixed(2)} ${cur}`;
}

/**
 * Trả về style badge cho OrderStatus
 */
export function getOrderStatusBadge(status: OrderStatus | string): { bg: string; text: string; border: string; label: string } {
  switch (status) {
    case 'Pending':
      return { bg: 'var(--badge-pending-bg)', text: 'var(--badge-pending-text)', border: 'var(--badge-pending-border)', label: 'Chờ xác nhận' };
    case 'Confirmed':
      return { bg: 'var(--badge-confirmed-bg)', text: 'var(--badge-confirmed-text)', border: 'var(--badge-confirmed-border)', label: 'Đã xác nhận' };
    case 'Shipped':
      return { bg: 'var(--badge-shipped-bg)', text: 'var(--badge-shipped-text)', border: 'var(--badge-shipped-border)', label: 'Đang giao hàng' };
    case 'Delivered':
      return { bg: 'var(--badge-delivered-bg)', text: 'var(--badge-delivered-text)', border: 'var(--badge-delivered-border)', label: 'Đã giao thành công' };
    case 'Cancelled':
      return { bg: 'var(--badge-cancelled-bg)', text: 'var(--badge-cancelled-text)', border: 'var(--badge-cancelled-border)', label: 'Đã hủy' };
    default:
      return { bg: 'var(--well-bg)', text: 'var(--text-secondary)', border: 'var(--border-color)', label: status };
  }
}

/**
 * Trả về style badge cho PaymentStatus
 */
export function getPaymentStatusBadge(status: PaymentStatus | string): { bg: string; text: string; border: string; label: string } {
  switch (status) {
    case 'Pending':
      return { bg: 'var(--badge-pending-bg)', text: 'var(--badge-pending-text)', border: 'var(--badge-pending-border)', label: 'Chưa thanh toán' };
    case 'Paid':
      return { bg: 'var(--badge-delivered-bg)', text: 'var(--badge-delivered-text)', border: 'var(--badge-delivered-border)', label: 'Đã thanh toán' };
    case 'Refunded':
      return { bg: 'var(--badge-refunded-bg)', text: 'var(--badge-refunded-text)', border: 'var(--badge-refunded-border)', label: 'Đã hoàn tiền' };
    default:
      return { bg: 'var(--well-bg)', text: 'var(--text-secondary)', border: 'var(--border-color)', label: status };
  }
}
