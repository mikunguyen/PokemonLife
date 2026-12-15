import React, { useState, useEffect } from 'react';
import type { AdminOrderDetail, OrderStatus } from '../../types/order';
import {
  formatVnDateTime,
  formatMoney,
  getOrderStatusBadge,
  getPaymentStatusBadge,
  getAdminErrorMessage
} from '../../services/adminOrdersApi';

interface AdminOrderDetailModalProps {
  order: AdminOrderDetail | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus: (id: number, status: OrderStatus, reason?: string) => Promise<void>;
  onUpdateSellerOrderStatus?: (orderId: number, sellerOrderId: number, status: OrderStatus, reason?: string) => Promise<void>;
  onUpdatePayment: (id: number, paymentStatus: 'Paid' | 'Refunded') => Promise<void>;
  isUpdating: boolean;
}

export const AdminOrderDetailModal: React.FC<AdminOrderDetailModalProps> = ({
  order,
  isOpen,
  onClose,
  onUpdateStatus,
  onUpdateSellerOrderStatus,
  onUpdatePayment,
  isUpdating
}) => {
  // Modal states for action confirmations
  const [confirmStatusAction, setConfirmStatusAction] = useState<OrderStatus | null>(null);
  const [cancelReason, setCancelReason] = useState('Admin hủy đơn hàng');
  const [confirmPaymentAction, setConfirmPaymentAction] = useState<'Paid' | 'Refunded' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmStatusAction(null);
    setConfirmPaymentAction(null);
    setCancelReason('Admin hủy đơn hàng');
    setActionError(null);
  }, [order?.id, isOpen]);

  if (!isOpen || !order) return null;

  const orderBadge = getOrderStatusBadge(order.orderStatus);
  const paymentBadge = getPaymentStatusBadge(order.paymentStatus);

  const handleExecuteStatusUpdate = async () => {
    if (!confirmStatusAction) return;
    setActionError(null);
    try {
      const reason = confirmStatusAction === 'Cancelled' ? (cancelReason.trim() || 'Admin hủy đơn hàng') : undefined;
      await onUpdateStatus(order.id, confirmStatusAction, reason);
      setConfirmStatusAction(null);
    } catch (err: unknown) {
      setActionError(getAdminErrorMessage(err, 'Lỗi khi cập nhật trạng thái đơn hàng.'));
      setConfirmStatusAction(null);
    }
  };

  const handleExecutePaymentUpdate = async () => {
    if (!confirmPaymentAction) return;
    setActionError(null);
    try {
      await onUpdatePayment(order.id, confirmPaymentAction);
      setConfirmPaymentAction(null);
    } catch (err: unknown) {
      setActionError(getAdminErrorMessage(err, 'Lỗi khi cập nhật trạng thái thanh toán.'));
      setConfirmPaymentAction(null);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--modal-overlay)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1050,
        padding: '1rem',
        overflowY: 'auto'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isUpdating) onClose();
      }}
    >
      <div
        className="poke-card"
        style={{
          width: '100%',
          maxWidth: '860px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          backgroundColor: 'var(--modal-bg)',
          boxShadow: 'var(--shadow-modal)'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--well-bg)'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
                Đơn hàng #{order.orderCode}
              </h2>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: orderBadge.bg,
                  color: orderBadge.text,
                  border: `1px solid ${orderBadge.border}`
                }}
              >
                {orderBadge.label}
              </span>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: paymentBadge.bg,
                  color: paymentBadge.text,
                  border: `1px solid ${paymentBadge.border}`
                }}
              >
                {paymentBadge.label}
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              Mã ID hệ thống: #{order.id} • Đặt lúc: {formatVnDateTime(order.createdAt)}
            </div>
          </div>

          <button
            type="button"
            className="poke-btn poke-btn-secondary"
            style={{ padding: '0.4rem 0.65rem', borderRadius: '50%' }}
            onClick={onClose}
            disabled={isUpdating}
            title="Đóng chi tiết"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Action error banner */}
          {actionError && (
            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'var(--weakness-bg)',
                border: '1px solid var(--weakness-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--weakness-text)',
                fontSize: '0.88rem',
                fontWeight: 600
              }}
            >
              ⚠️ {actionError}
            </div>
          )}

          {/* Quick Action Control Panel */}
          <div
            style={{
              padding: '1rem 1.25rem',
              backgroundColor: 'var(--well-bg)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                Thao tác quản trị viên
              </span>
              {isUpdating && (
                <span style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
                  Đang xử lý giao dịch...
                </span>
              )}
            </div>

            {/* Status Transition Actions */}
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', minWidth: '100px' }}>
                Trạng thái đơn:
              </span>

              {order.orderStatus === 'Pending' && (
                <>
                  <button
                    type="button"
                    className="poke-btn poke-btn-primary poke-btn-sm"
                    onClick={() => { setConfirmStatusAction('Confirmed'); setActionError(null); }}
                    disabled={isUpdating}
                  >
                    ✓ Xác nhận đơn (Confirmed)
                  </button>
                  <button
                    type="button"
                    className="poke-btn poke-btn-sm"
                    style={{ backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' }}
                    onClick={() => { setConfirmStatusAction('Cancelled'); setActionError(null); }}
                    disabled={isUpdating}
                  >
                    ✕ Hủy đơn & Hoàn kho
                  </button>
                </>
              )}

              {order.orderStatus === 'Confirmed' && (
                <>
                  <button
                    type="button"
                    className="poke-btn poke-btn-primary poke-btn-sm"
                    onClick={() => { setConfirmStatusAction('Shipped'); setActionError(null); }}
                    disabled={isUpdating}
                  >
                    🚚 Giao hàng (Shipped)
                  </button>
                  <button
                    type="button"
                    className="poke-btn poke-btn-sm"
                    style={{ backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' }}
                    onClick={() => { setConfirmStatusAction('Cancelled'); setActionError(null); }}
                    disabled={isUpdating}
                  >
                    ✕ Hủy đơn & Hoàn kho
                  </button>
                </>
              )}

              {order.orderStatus === 'Shipped' && (
                <button
                  type="button"
                  className="poke-btn poke-btn-sm"
                  style={{ backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)' }}
                  onClick={() => { setConfirmStatusAction('Delivered'); setActionError(null); }}
                  disabled={isUpdating}
                >
                  🎉 Đánh dấu đã giao hàng (Delivered)
                </button>
              )}

              {order.orderStatus === 'Delivered' && (
                <span style={{ fontSize: '0.85rem', color: 'var(--strength-text)', fontWeight: 600 }}>
                  ✓ Đơn hàng đã giao thành công. Không thể đổi trạng thái.
                </span>
              )}

              {order.orderStatus === 'Cancelled' && (
                <span style={{ fontSize: '0.85rem', color: 'var(--weakness-text)', fontWeight: 600 }}>
                  ✕ Đơn hàng đã hủy và tồn kho đã được hoàn trả.
                </span>
              )}
            </div>

            {/* Payment Transition Actions */}
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center', borderTop: '1px dashed var(--border-color)', paddingTop: '0.75rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', minWidth: '100px' }}>
                Thanh toán COD:
              </span>

              {order.paymentStatus === 'Pending' && order.orderStatus !== 'Cancelled' && (
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  style={{ color: 'var(--badge-delivered-text)', borderColor: 'var(--badge-delivered-border)' }}
                  onClick={() => { setConfirmPaymentAction('Paid'); setActionError(null); }}
                  disabled={isUpdating}
                >
                  💵 Đánh dấu đã thu tiền (Paid)
                </button>
              )}

              {order.paymentStatus === 'Paid' && (
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  style={{ color: 'var(--badge-refunded-text)', borderColor: 'var(--badge-refunded-border)' }}
                  onClick={() => { setConfirmPaymentAction('Refunded'); setActionError(null); }}
                  disabled={isUpdating}
                >
                  ↩️ Ghi nhận hoàn tiền (Refunded)
                </button>
              )}

              {order.paymentStatus === 'Refunded' && (
                <span style={{ fontSize: '0.85rem', color: 'var(--badge-refunded-text)', fontWeight: 600 }}>
                  • Đã hoàn tiền cho đơn hàng này.
                </span>
              )}

              {order.orderStatus === 'Cancelled' && order.paymentStatus === 'Pending' && (
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Đơn đã hủy, không thể thu tiền COD.
                </span>
              )}
            </div>
          </div>

          {/* Section: Customer & Delivery Information */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
            {/* Customer Account Box */}
            <div
              style={{
                padding: '1rem 1.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--card-bg)'
              }}
            >
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                👤 Thông tin người đặt (Account)
              </h4>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
                <div><strong>Tên tài khoản:</strong> {order.user?.username || 'Khách vãng lai'}</div>
                <div><strong>Email:</strong> {order.user?.email || '—'}</div>
                <div><strong>User ID:</strong> #{order.userId}</div>
              </div>
            </div>

            {/* Recipient Box */}
            <div
              style={{
                padding: '1rem 1.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--card-bg)'
              }}
            >
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                📍 Người nhận & Địa chỉ giao hàng
              </h4>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
                <div><strong>Người nhận:</strong> {order.recipientName}</div>
                <div><strong>Điện thoại:</strong> {order.phoneNumber}</div>
                <div><strong>Địa chỉ:</strong> {order.shippingAddress}</div>
                {order.note && (
                  <div style={{ marginTop: '0.35rem', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                    <strong>Ghi chú:</strong> "{order.note}"
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section: Seller Sub-Orders (Phase 3) or Snapshot Order Items */}
          {order.sellerOrders && order.sellerOrders.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  📦 Phân tách theo Seller / Official Store ({order.sellerOrders.length} kiện)
                </h4>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Tổng {order.items.length} mặt hàng
                </span>
              </div>
              {order.sellerOrders.map(sub => {
                const sb = getOrderStatusBadge(sub.orderStatus);
                return (
                  <div key={sub.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                    <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                            {sub.sourceType === 'Official' ? '🏢' : '🏪'} {sub.sellerNameSnapshot}
                          </strong>
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>#{sub.sellerOrderCode}</span>
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)', backgroundColor: sb.bg, color: sb.text, border: `1px solid ${sb.border}` }}>
                            {sb.label}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                          Tạm tính: <strong>{formatMoney(sub.subtotal, order.currency)}</strong> • Ship: <strong>{formatMoney(sub.shippingFee, order.currency)}</strong> • Tổng kiện: <strong>{formatMoney(sub.totalAmount, order.currency)}</strong>
                        </div>
                      </div>

                      {onUpdateSellerOrderStatus && sub.orderStatus !== 'Delivered' && sub.orderStatus !== 'Cancelled' && (
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {sub.orderStatus === 'Pending' && (
                            <button
                              type="button"
                              className="poke-btn poke-btn-primary poke-btn-sm"
                              disabled={isUpdating}
                              onClick={() => void onUpdateSellerOrderStatus(order.id, sub.id, 'Confirmed')}
                            >
                              Xác nhận kiện
                            </button>
                          )}
                          {sub.orderStatus === 'Confirmed' && (
                            <button
                              type="button"
                              className="poke-btn poke-btn-primary poke-btn-sm"
                              disabled={isUpdating}
                              onClick={() => void onUpdateSellerOrderStatus(order.id, sub.id, 'Shipped')}
                            >
                              Giao kiện
                            </button>
                          )}
                          {sub.orderStatus === 'Shipped' && (
                            <button
                              type="button"
                              className="poke-btn poke-btn-primary poke-btn-sm"
                              disabled={isUpdating}
                              onClick={() => void onUpdateSellerOrderStatus(order.id, sub.id, 'Delivered')}
                            >
                              Hoàn thành kiện
                            </button>
                          )}
                          {(sub.orderStatus === 'Pending' || sub.orderStatus === 'Confirmed') && (
                            <button
                              type="button"
                              className="poke-btn poke-btn-secondary poke-btn-sm"
                              style={{ color: 'var(--weakness-text)' }}
                              disabled={isUpdating}
                              onClick={() => void onUpdateSellerOrderStatus(order.id, sub.id, 'Cancelled', 'Admin cancelled seller sub-order')}
                            >
                              Hủy kiện
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                        <tbody>
                          {sub.items.map((item, idx) => (
                            <tr key={item.id || idx} style={{ borderBottom: idx < sub.items.length - 1 ? '1px solid var(--border-color)' : 'none', backgroundColor: 'var(--card-bg)' }}>
                              <td style={{ padding: '0.6rem 0.9rem', fontWeight: 600 }}>{item.productName}</td>
                              <td style={{ padding: '0.6rem 0.9rem', color: 'var(--text-secondary)' }}>{item.selectedSize || '—'}</td>
                              <td style={{ padding: '0.6rem 0.9rem', textAlign: 'right' }}>{formatMoney(item.unitPrice, order.currency)}</td>
                              <td style={{ padding: '0.6rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>×{item.quantity}</td>
                              <td style={{ padding: '0.6rem 0.9rem', textAlign: 'right', fontWeight: 700 }}>{formatMoney(item.lineTotal, order.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>
                📦 Danh sách sản phẩm (Snapshot thời điểm đặt)
              </h4>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {order.items.length} mặt hàng
              </span>
            </div>

            <div
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                overflowX: 'auto'
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '0.75rem 1rem', width: '60px' }}>Ảnh</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Tên sản phẩm</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Kích thước</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Đơn giá</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Số lượng</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr
                      key={item.id || idx}
                      style={{
                        borderBottom: idx < order.items.length - 1 ? '1px solid var(--border-color)' : 'none',
                        backgroundColor: 'var(--card-bg)'
                      }}
                    >
                      <td style={{ padding: '0.75rem 1rem' }}>
                        {item.productImage ? (
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            style={{ width: '44px', height: '44px', objectFit: 'contain', borderRadius: '6px' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '44px',
                              height: '44px',
                              backgroundColor: 'var(--well-bg)',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.2rem'
                            }}
                          >
                            🛍️
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', fontWeight: 600, color: 'var(--text-main)' }}>
                        <div>{item.productName}</div>
                        {item.productId === null && (
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            (Sản phẩm gốc đã ngừng bán / đã xóa khỏi danh mục)
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>
                        {item.selectedSize ? (
                          <span style={{ padding: '2px 6px', backgroundColor: 'var(--well-bg)', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                            {item.selectedSize}
                          </span>
                        ) : '—'}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: 'var(--text-secondary)' }}>
                        {formatMoney(item.unitPrice, order.currency)}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 700 }}>
                        {item.quantity}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                        {formatMoney(item.lineTotal, order.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Section: Financial & Timeline Details */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
            {/* Timeline Events */}
            <div
              style={{
                padding: '1rem 1.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--card-bg)'
              }}
            >
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                🕒 Nhật ký & Mốc thời gian (UTC+7)
              </h4>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div><strong>Khởi tạo:</strong> {formatVnDateTime(order.createdAt)}</div>
                <div><strong>Cập nhật gần nhất:</strong> {formatVnDateTime(order.updatedAt)}</div>
                {order.paidAt && <div><strong>Thời điểm thanh toán:</strong> {formatVnDateTime(order.paidAt)}</div>}
                {order.refundedAt && <div><strong>Thời điểm hoàn tiền:</strong> {formatVnDateTime(order.refundedAt)}</div>}
                {order.cancelledAt && (
                  <div style={{ color: 'var(--weakness-text)' }}>
                    <strong>Hủy lúc:</strong> {formatVnDateTime(order.cancelledAt)}
                    {order.cancellationReason && <div><strong>Lý do hủy:</strong> "{order.cancellationReason}"</div>}
                  </div>
                )}
              </div>
            </div>

            {/* Financial Summary Box */}
            <div
              style={{
                padding: '1rem 1.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--well-bg)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                  💰 Quyết toán tài chính
                </h4>
                <div style={{ fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Tạm tính (Subtotal):</span>
                    <span>{formatMoney(order.subtotal, order.currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Phí vận chuyển:</span>
                    <span>{formatMoney(order.shippingFee, order.currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Phương thức:</span>
                    <span style={{ fontWeight: 600 }}>{order.paymentMethod}</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '0.75rem',
                  marginTop: '0.75rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline'
                }}
              >
                <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-main)' }}>Tổng thanh toán:</span>
                <span style={{ fontWeight: 800, fontSize: '1.3rem', color: 'var(--accent-primary)' }}>
                  {formatMoney(order.totalAmount, order.currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '1rem 1.5rem',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'flex-end',
            backgroundColor: 'var(--well-bg)'
          }}
        >
          <button
            type="button"
            className="poke-btn poke-btn-secondary"
            onClick={onClose}
            disabled={isUpdating}
          >
            Đóng cửa sổ
          </button>
        </div>
      </div>

      {/* SUB-MODAL 1: STATUS CHANGE CONFIRMATION */}
      {confirmStatusAction && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '1rem'
          }}
        >
          <div
            className="poke-card"
            style={{
              maxWidth: '480px',
              width: '100%',
              padding: '1.5rem',
              backgroundColor: 'var(--modal-bg)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-modal)'
            }}
          >
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--text-main)' }}>
              {confirmStatusAction === 'Cancelled' ? '⚠️ Xác nhận hủy đơn hàng' : 'Xác nhận cập nhật trạng thái'}
            </h3>

            {confirmStatusAction === 'Cancelled' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--weakness-text)', lineHeight: 1.5 }}>
                  <strong>CẢNH BÁO:</strong> Hủy đơn hàng này sẽ thực hiện <strong>hoàn trả số lượng tồn kho</strong> cho toàn bộ sản phẩm trong đơn.
                </p>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  Lý do hủy đơn:
                  <textarea
                    rows={3}
                    className="poke-input"
                    style={{ width: '100%', marginTop: '0.35rem', padding: '0.5rem', borderRadius: '6px' }}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Nhập lý do hủy đơn hàng..."
                  />
                </label>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                Bạn có chắc chắn muốn chuyển trạng thái đơn hàng #{order.orderCode} sang{' '}
                <strong>{confirmStatusAction}</strong>?
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                onClick={() => setConfirmStatusAction(null)}
                disabled={isUpdating}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                className={`poke-btn ${confirmStatusAction === 'Cancelled' ? 'poke-btn-danger' : 'poke-btn-primary'}`}
                style={confirmStatusAction === 'Cancelled' ? { backgroundColor: '#EF4444', color: '#FFF' } : {}}
                onClick={handleExecuteStatusUpdate}
                disabled={isUpdating}
              >
                {isUpdating ? 'Đang lưu...' : (confirmStatusAction === 'Cancelled' ? 'Xác nhận hủy & Hoàn kho' : 'Đồng ý chuyển trạng thái')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODAL 2: PAYMENT STATUS CONFIRMATION */}
      {confirmPaymentAction && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '1rem'
          }}
        >
          <div
            className="poke-card"
            style={{
              maxWidth: '480px',
              width: '100%',
              padding: '1.5rem',
              backgroundColor: 'var(--modal-bg)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-modal)'
            }}
          >
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--text-main)' }}>
              {confirmPaymentAction === 'Paid' ? '💵 Xác nhận thu tiền COD' : '↩️ Xác nhận hoàn tiền (Refund)'}
            </h3>

            {confirmPaymentAction === 'Paid' ? (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: 1.5 }}>
                Xác nhận khách hàng đã thanh toán đầy đủ{' '}
                <strong style={{ color: 'var(--accent-primary)' }}>
                  {formatMoney(order.totalAmount, order.currency)}
                </strong>{' '}
                bằng tiền mặt khi giao hàng?
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#C2410C', lineHeight: 1.5 }}>
                  Bạn đang chuẩn bị đánh dấu hoàn tiền cho đơn hàng #{order.orderCode} với số tiền{' '}
                  <strong>{formatMoney(order.totalAmount, order.currency)}</strong>.
                </p>
                <div
                  style={{
                    backgroundColor: 'var(--well-bg)',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)'
                  }}
                >
                  ℹ️ <strong>Lưu ý:</strong> Thao tác này chỉ ghi nhận trạng thái hoàn tiền trên hệ thống kế toán nội bộ và khấu trừ vào doanh thu thực thu, không tự động kích hoạt chuyển tiền ngân hàng.
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                onClick={() => setConfirmPaymentAction(null)}
                disabled={isUpdating}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                className="poke-btn poke-btn-primary"
                onClick={handleExecutePaymentUpdate}
                disabled={isUpdating}
              >
                {isUpdating ? 'Đang lưu...' : 'Xác nhận thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
