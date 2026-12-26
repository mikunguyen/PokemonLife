import React, { useState, useEffect, useCallback } from 'react';
import type { User } from '../../types/auth';
import type { UserOrderResponse, SellerOrderSummary, PaymentTransactionDto } from '../../types/order';
import { userOrdersApi, userCartApi, getUserErrorMessage } from '../../services/userOrdersApi';
import { PaymentSandboxModal } from './PaymentSandboxModal';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatMoney,
  formatVnDateTime,
  getOrderStatusBadge,
  getPaymentStatusBadge
} from '../../services/adminOrdersApi';

interface MyOrdersPageProps {
  currentUser: User | null;
  onNavigateToStore: () => void;
  onOpenSignIn: () => void;
  onCartUpdated?: () => Promise<void>;
  onOpenCart?: () => void;
}

const ORDER_STATUS_FILTERS = ['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;

export const MyOrdersPage: React.FC<MyOrdersPageProps> = ({
  currentUser,
  onNavigateToStore,
  onOpenSignIn,
  onCartUpdated,
  onOpenCart
}) => {
  const { t } = useI18n();
  const [orders, setOrders] = useState<UserOrderResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail modal state
  const [selectedOrder, setSelectedOrder] = useState<UserOrderResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Cancel confirmation modal state
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelSubOrderTarget, setCancelSubOrderTarget] = useState<SellerOrderSummary | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Verified review modal state
  const [reviewTarget, setReviewTarget] = useState<{
    orderId: number;
    sellerOrderId: number;
    productId: number;
    productName: string;
    shopName: string;
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Toast, Buy Again & Online Payment Sandbox state
  const [buyAgainBusyId, setBuyAgainBusyId] = useState<number | null>(null);
  const [paySessionBusyId, setPaySessionBusyId] = useState<number | null>(null);
  const [activePaymentModal, setActivePaymentModal] = useState<{
    tx: PaymentTransactionDto;
    orderCode: string;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const handleOpenSandboxPay = async (order: UserOrderResponse) => {
    setPaySessionBusyId(order.id);
    try {
      const tx = order.latestPaymentTransaction && order.latestPaymentTransaction.status === 'Pending'
        ? order.latestPaymentTransaction
        : await userOrdersApi.createOrGetOrderPaymentSession(order.id, order.paymentMethod);
      setActivePaymentModal({ tx, orderCode: order.orderCode });
    } catch (err) {
      showToast(getUserErrorMessage(err, 'Không thể khởi tạo phiên thanh toán.'), 'error');
    } finally {
      setPaySessionBusyId(null);
    }
  };

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3200);
  };

  const handleBuyAgain = async (order: UserOrderResponse) => {
    const validItems = (order.items || []).filter(it => it.productId !== null);
    if (validItems.length === 0) {
      showToast('No purchasable items remain from this order.', 'error');
      return;
    }

    setBuyAgainBusyId(order.id);
    let addedCount = 0;
    let skippedCount = 0;
    for (const it of validItems) {
      try {
        await userCartApi.addToCart(
          it.productId!,
          Math.max(1, it.quantity),
          it.selectedSize || undefined,
          it.customCardId
            ? { customCardId: it.customCardId, customFinish: it.customFinish || undefined }
            : undefined
        );
        addedCount += 1;
      } catch {
        skippedCount += 1;
      }
    }

    if (onCartUpdated) await onCartUpdated();
    setBuyAgainBusyId(null);

    if (addedCount > 0) {
      showToast(
        skippedCount > 0
          ? `Added ${addedCount} item(s) to cart (${skippedCount} unavailable skipped).`
          : `Added ${addedCount} item(s) to cart!`,
        'success'
      );
      onOpenCart?.();
    } else {
      showToast('All items from this order are currently out of stock or unavailable.', 'error');
    }
  };

  const loadOrders = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await userOrdersApi.getMyOrders(page, 10, statusFilter);
      setOrders(res.orders || []);
      setTotalCount(res.totalCount || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: unknown) {
      setOrders([]);
      setError(getUserErrorMessage(err, 'Không thể tải danh sách đơn hàng của bạn.'));
    } finally {
      setLoading(false);
    }
  }, [currentUser, page, statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleOpenDetail = async (id: number) => {
    setDetailLoading(true);
    setCancelError(null);
    try {
      const detail = await userOrdersApi.getOrderDetail(id);
      setSelectedOrder(detail);
      setCancelConfirmOpen(false);
      setCancelReason('');
    } catch (err: unknown) {
      showToast(getUserErrorMessage(err, 'Không thể tải chi tiết đơn hàng.'), 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!selectedOrder) return;
    setCancelling(true);
    setCancelError(null);
    try {
      if (cancelSubOrderTarget) {
        const res = await userOrdersApi.cancelSellerOrder(selectedOrder.id, cancelSubOrderTarget.id, cancelReason);
        showToast(res.message || `Đã hủy kiện #${cancelSubOrderTarget.sellerOrderCode}.`);
        setSelectedOrder(res.order);
      } else {
        const res = await userOrdersApi.cancelOrder(selectedOrder.id, cancelReason);
        showToast(res.message || `Đã hủy đơn hàng #${selectedOrder.orderCode}.`);
        const updated = await userOrdersApi.getOrderDetail(selectedOrder.id);
        setSelectedOrder(updated);
      }
      setCancelConfirmOpen(false);
      setCancelSubOrderTarget(null);
      await loadOrders();
    } catch (err: unknown) {
      const msg = getUserErrorMessage(err, 'Không thể hủy đơn hàng này.');
      setCancelError(msg);
      showToast(msg, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (reviewComment.trim().length < 5) {
      showToast('Nội dung đánh giá cần ít nhất 5 ký tự.', 'error');
      return;
    }
    setReviewBusy(true);
    try {
      await marketplaceApi.createVerifiedReview({
        orderId: reviewTarget.orderId,
        sellerOrderId: reviewTarget.sellerOrderId,
        productId: reviewTarget.productId,
        rating: reviewRating,
        title: reviewTitle.trim() || undefined,
        comment: reviewComment.trim()
      });
      showToast(`Đã gửi đánh giá cho "${reviewTarget.productName}"!`, 'success');
      setReviewTarget(null);
      setReviewTitle('');
      setReviewComment('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Không thể gửi đánh giá.', 'error');
    } finally {
      setReviewBusy(false);
    }
  };

  if (!currentUser) {
    return (
      <div
        className="poke-card"
        style={{
          textAlign: 'center',
          padding: '3.5rem 1.5rem',
          maxWidth: '520px',
          margin: '3rem auto',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🔒</div>
        <h2 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Đăng nhập để xem đơn hàng</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '0 0 1.5rem' }}>
          Vui lòng đăng nhập tài khoản PokémonLife để theo dõi các đơn hàng của bạn.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button type="button" className="poke-btn poke-btn-secondary" onClick={onNavigateToStore}>
            Về cửa hàng
          </button>
          <button type="button" className="poke-btn poke-btn-primary" onClick={onOpenSignIn}>
            Đăng nhập
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1060px', margin: '0 auto', padding: '1.5rem 1rem 3rem' }}>
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: toast.type === 'success' ? '#047857' : '#B91C1C',
            color: '#FFFFFF',
            padding: '0.85rem 1.4rem',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
            zIndex: 1300,
            fontSize: '0.9rem',
            fontWeight: 700
          }}
        >
          {toast.type === 'success' ? '✓ ' : '⚠️ '}
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {t('orders.title')}
          </h1>
          <p style={{ margin: '0.3rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {t('orders.subtitle')}
          </p>
        </div>
        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={onNavigateToStore}>
          {t('orders.continueShopping')}
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="poke-filter-bar" style={{ marginBottom: '1.25rem' }}>
        <div className="poke-filter-pills">
          {ORDER_STATUS_FILTERS.map(st => (
            <button
              key={st}
              type="button"
              className={`poke-filter-pill ${statusFilter === st ? 'active' : ''}`}
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
            >
              {st === 'All' ? t('orders.all') : st}
            </button>
          ))}
        </div>
        <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
          {t('orders.totalCount')}: {totalCount}
        </span>
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            padding: '1.5rem',
            backgroundColor: 'var(--weakness-bg)',
            border: '1px solid var(--weakness-border)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--weakness-text)',
            textAlign: 'center',
            fontWeight: 600
          }}
        >
          ⚠️ {error}
          <div style={{ marginTop: '0.5rem' }}>
            <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={loadOrders}>
              Thử lại
            </button>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-secondary)' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>⏳</div>
          <div style={{ fontWeight: 600 }}>Đang tải danh sách đơn hàng...</div>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && orders.length === 0 && (
        <div className="poke-card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📭</div>
          <h3 style={{ margin: '0 0 0.35rem', color: 'var(--text-main)' }}>Chưa có đơn hàng nào</h3>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            {statusFilter === 'All'
              ? 'Bạn chưa đặt đơn hàng nào trên PokémonLife.'
              : `Không có đơn hàng nào ở trạng thái ${statusFilter}.`}
          </p>
          <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={onNavigateToStore}>
            Mua sắm ngay
          </button>
        </div>
      )}

      {/* Order Cards List */}
      {!loading && !error && orders.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {orders.map(order => {
            const oBadge = getOrderStatusBadge(order.orderStatus);
            const pBadge = getPaymentStatusBadge(order.paymentStatus);

            return (
              <div
                key={order.id}
                className="poke-card"
                style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-lg)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
                  <div>
                    <span style={{ fontWeight: 800, fontSize: '1.02rem', color: 'var(--accent-primary)' }}>
                      #{order.orderCode}
                    </span>
                    <span style={{ marginLeft: '0.75rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {formatVnDateTime(order.createdAt)}
                    </span>
                    {order.sellerOrders && order.sellerOrders.length > 1 && (
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', backgroundColor: 'var(--info-bg)', color: '#1D4ED8', border: '1px solid var(--info-border)' }}>
                        {order.sellerOrders.length} kiện hàng
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{
                      fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
                      backgroundColor: oBadge.bg, color: oBadge.text, border: `1px solid ${oBadge.border}`
                    }}>
                      {oBadge.label}
                    </span>
                    <span style={{
                      fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
                      backgroundColor: pBadge.bg, color: pBadge.text, border: `1px solid ${pBadge.border}`
                    }}>
                      {pBadge.label}
                    </span>
                  </div>
                </div>

                {/* Items quick preview */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {order.items.slice(0, 2).map(it => (
                    <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                        {it.productImage ? (
                          <img src={it.productImage} alt={it.productName} style={{ width: '38px', height: '38px', objectFit: 'cover', borderRadius: '6px' }} />
                        ) : (
                          <div style={{ width: '38px', height: '38px', borderRadius: '6px', backgroundColor: 'var(--well-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🛍️</div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {it.productName}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                            {it.selectedSize ? `Size: ${it.selectedSize} • ` : ''}SL: {it.quantity}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)', flexShrink: 0 }}>
                        {formatMoney(it.lineTotal, order.currency)}
                      </div>
                    </div>
                  ))}
                  {order.items.length > 2 && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      + {order.items.length - 2} sản phẩm khác
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderTop: '1px dashed var(--border-color)', paddingTop: '0.75rem' }}>
                  <div style={{ fontSize: '0.9rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{t('cart.total')} ({order.paymentMethod}): </span>
                    <strong style={{ fontSize: '1.05rem', color: 'var(--accent-primary)' }}>
                      {formatMoney(order.totalAmount, order.currency)}
                    </strong>
                    {order.voucherCode && (order.discountAmount ?? 0) > 0 && (
                      <span style={{ marginLeft: '8px', fontSize: '0.74rem', fontWeight: 700, color: 'var(--strength-text)' }}>
                        (🎟️ {order.voucherCode}: -{formatMoney(order.discountAmount ?? 0, order.currency)})
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {order.paymentMethod !== 'COD' && order.paymentStatus === 'Pending' && order.orderStatus !== 'Cancelled' && (
                      <button
                        type="button"
                        className="poke-btn poke-btn-primary poke-btn-sm"
                        style={{ backgroundColor: '#4F46E5', borderColor: '#4F46E5' }}
                        disabled={paySessionBusyId === order.id}
                        onClick={() => void handleOpenSandboxPay(order)}
                      >
                        {paySessionBusyId === order.id ? '...' : t('orders.payNow')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      disabled={buyAgainBusyId === order.id}
                      onClick={() => void handleBuyAgain(order)}
                    >
                      {buyAgainBusyId === order.id ? '...' : t('orders.buyAgain')}
                    </button>
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary poke-btn-sm"
                      disabled={detailLoading}
                      onClick={() => void handleOpenDetail(order.id)}
                    >
                      {t('orders.viewDetails')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Trang {page} / {totalPages}
          </span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              className="poke-btn poke-btn-secondary poke-btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage(p => Math.max(1, p - 1))}
            >
              ← Trước
            </button>
            <button
              type="button"
              className="poke-btn poke-btn-secondary poke-btn-sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            >
              Sau →
            </button>
          </div>
        </div>
      )}

      {/* ORDER DETAIL MODAL */}
      {selectedOrder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'var(--modal-overlay)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1050,
            padding: '1rem'
          }}
          onClick={e => {
            if (e.target === e.currentTarget && !cancelling) setSelectedOrder(null);
          }}
        >
          <div
            className="poke-card"
            style={{
              width: '100%',
              maxWidth: '800px',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--modal-bg)',
              boxShadow: 'var(--shadow-modal)',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    Chi tiết đơn #{selectedOrder.orderCode}
                  </h2>
                  {(() => {
                    const ob = getOrderStatusBadge(selectedOrder.orderStatus);
                    const pb = getPaymentStatusBadge(selectedOrder.paymentStatus);
                    return (
                      <>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)', backgroundColor: ob.bg, color: ob.text, border: `1px solid ${ob.border}` }}>
                          {ob.label}
                        </span>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)', backgroundColor: pb.bg, color: pb.text, border: `1px solid ${pb.border}` }}>
                          {pb.label}
                        </span>
                      </>
                    );
                  })()}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Đặt lúc: {formatVnDateTime(selectedOrder.createdAt)}
                </div>
              </div>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                style={{ padding: '0.4rem 0.65rem', borderRadius: '50%' }}
                onClick={() => setSelectedOrder(null)}
                disabled={cancelling}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {cancelError && (
                <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--weakness-bg)', border: '1px solid var(--weakness-border)', borderRadius: 'var(--radius-md)', color: 'var(--weakness-text)', fontWeight: 600, fontSize: '0.88rem' }}>
                  ⚠️ {cancelError}
                </div>
              )}

              {/* Recipient & Timeline */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', fontSize: '0.88rem', lineHeight: 1.6 }}>
                  <div style={{ fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                    📍 Địa chỉ nhận hàng
                  </div>
                  <div><strong>Người nhận:</strong> {selectedOrder.recipientName}</div>
                  <div><strong>Điện thoại:</strong> {selectedOrder.phoneNumber}</div>
                  <div><strong>Địa chỉ:</strong> {selectedOrder.shippingAddress}</div>
                  {selectedOrder.note && <div><strong>Ghi chú:</strong> "{selectedOrder.note}"</div>}
                </div>

                <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', fontSize: '0.88rem', lineHeight: 1.6 }}>
                  <div style={{ fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                    🕒 Thông tin xử lý
                  </div>
                  <div><strong>Phương thức:</strong> {selectedOrder.paymentMethod}</div>
                  <div><strong>Cập nhật cuối:</strong> {formatVnDateTime(selectedOrder.updatedAt)}</div>
                  {selectedOrder.paidAt && <div><strong>Đã thanh toán:</strong> {formatVnDateTime(selectedOrder.paidAt)}</div>}
                  {selectedOrder.refundedAt && <div><strong>Đã hoàn tiền:</strong> {formatVnDateTime(selectedOrder.refundedAt)}</div>}
                  {selectedOrder.cancelledAt && (
                    <div style={{ color: 'var(--weakness-text)' }}>
                      <strong>Hủy lúc:</strong> {formatVnDateTime(selectedOrder.cancelledAt)}
                      {selectedOrder.cancellationReason && <div><strong>Lý do:</strong> "{selectedOrder.cancellationReason}"</div>}
                    </div>
                  )}
                </div>
              </div>

              {/* Seller Sub-orders Breakdown (Phase 3) or Flat Order Items fallback */}
              {selectedOrder.sellerOrders && selectedOrder.sellerOrders.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                    📦 Chi tiết từng kiện hàng ({selectedOrder.sellerOrders.length} kiện)
                  </div>
                  {selectedOrder.sellerOrders.map(sub => {
                    const sb = getOrderStatusBadge(sub.orderStatus);
                    return (
                      <div key={sub.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                        <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>
                                {sub.sourceType === 'Official' ? '🏢' : '🏪'} {sub.sellerNameSnapshot}
                              </strong>
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>#{sub.sellerOrderCode}</span>
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)', backgroundColor: sb.bg, color: sb.text, border: `1px solid ${sb.border}` }}>
                                {sb.label}
                              </span>
                            </div>
                            {(sub.carrierName || sub.trackingNumber) && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                                Vận chuyển: <strong>{sub.carrierName || 'Đơn vị vận chuyển'}</strong>{sub.trackingNumber ? ` • Mã vận đơn: ${sub.trackingNumber}` : ''}
                              </div>
                            )}
                            {sub.cancelledAt && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--weakness-text)', marginTop: '3px' }}>
                                Đã hủy ({sub.cancelledBy || 'System'}): {sub.cancellationReason || 'Không có lý do'}
                              </div>
                            )}
                          </div>
                          {sub.orderStatus === 'Pending' && (
                            <button
                              type="button"
                              className="poke-btn poke-btn-sm"
                              style={{ backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' }}
                              disabled={cancelling}
                              onClick={() => {
                                setCancelError(null);
                                setCancelSubOrderTarget(sub);
                                setCancelReason('');
                                setCancelConfirmOpen(true);
                              }}
                            >
                              ✕ Hủy kiện này
                            </button>
                          )}
                        </div>

                        <div style={{ overflowX: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                            <tbody>
                              {sub.items.map(it => (
                                <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                  <td style={{ padding: '0.6rem 0.9rem', fontWeight: 600 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                      {it.productImage ? (
                                        <img src={it.productImage} alt={it.productName} style={{ width: '34px', height: '34px', objectFit: 'cover', borderRadius: '6px' }} />
                                      ) : (
                                        <div style={{ width: '34px', height: '34px', borderRadius: '6px', backgroundColor: 'var(--well-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🛍️</div>
                                      )}
                                      <div>
                                        <div>{it.productName}</div>
                                        {it.customDesignSnapshot && (
                                          <div style={{ fontSize: '0.72rem', color: 'var(--accent-primary)', fontWeight: 700 }}>
                                            ✨ Custom Card Snapshot: {it.customDesignSnapshot.cardName} ({it.customDesignSnapshot.templateId})
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td style={{ padding: '0.6rem 0.9rem', color: 'var(--text-secondary)' }}>{it.variantSnapshot || it.selectedSize || '—'}</td>
                                  <td style={{ padding: '0.6rem 0.9rem', textAlign: 'right' }}>{formatMoney(it.unitPrice, selectedOrder.currency)}</td>
                                  <td style={{ padding: '0.6rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>×{it.quantity}</td>
                                  <td style={{ padding: '0.6rem 0.9rem', textAlign: 'right', fontWeight: 700 }}>
                                    <div>{formatMoney(it.lineTotal, selectedOrder.currency)}</div>
                                    {sub.orderStatus === 'Delivered' && it.productId !== null && (
                                      <button
                                        type="button"
                                        className="poke-btn poke-btn-secondary poke-btn-sm"
                                        style={{ marginTop: '4px', padding: '2px 7px', fontSize: '0.72rem' }}
                                        onClick={() => {
                                          setReviewTarget({
                                            orderId: selectedOrder.id,
                                            sellerOrderId: sub.id,
                                            productId: it.productId!,
                                            productName: it.productName,
                                            shopName: sub.sellerNameSnapshot
                                          });
                                          setReviewRating(5);
                                          setReviewTitle('');
                                          setReviewComment('');
                                        }}
                                      >
                                        ⭐ Đánh giá
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div style={{ padding: '0.55rem 0.9rem', backgroundColor: 'var(--card-bg)', display: 'flex', justifyContent: 'flex-end', gap: '1rem', flexWrap: 'wrap', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          <span>Tạm tính kiện: <strong>{formatMoney(sub.subtotal, selectedOrder.currency)}</strong></span>
                          <span>Phí ship kiện: <strong>{sub.shippingFee === 0 ? 'MIỄN PHÍ' : formatMoney(sub.shippingFee, selectedOrder.currency)}</strong></span>
                          <span style={{ color: 'var(--text-main)' }}>Tổng kiện: <strong style={{ color: 'var(--accent-primary)' }}>{formatMoney(sub.totalAmount, selectedOrder.currency)}</strong></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)' }}>
                        <th style={{ padding: '0.7rem 0.9rem' }}>Sản phẩm</th>
                        <th style={{ padding: '0.7rem 0.9rem' }}>Kích cỡ</th>
                        <th style={{ padding: '0.7rem 0.9rem', textAlign: 'right' }}>Đơn giá</th>
                        <th style={{ padding: '0.7rem 0.9rem', textAlign: 'center' }}>SL</th>
                        <th style={{ padding: '0.7rem 0.9rem', textAlign: 'right' }}>Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map(it => (
                        <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '0.7rem 0.9rem', fontWeight: 600 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              {it.productImage ? (
                                <img src={it.productImage} alt={it.productName} style={{ width: '38px', height: '38px', objectFit: 'cover', borderRadius: '6px' }} />
                              ) : (
                                <div style={{ width: '38px', height: '38px', borderRadius: '6px', backgroundColor: 'var(--well-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🛍️</div>
                              )}
                              <div>
                                <div>{it.productName}</div>
                                {it.productId === null && (
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>(Sản phẩm ngừng kinh doanh)</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '0.7rem 0.9rem', color: 'var(--text-secondary)' }}>{it.selectedSize || '—'}</td>
                          <td style={{ padding: '0.7rem 0.9rem', textAlign: 'right' }}>{formatMoney(it.unitPrice, selectedOrder.currency)}</td>
                          <td style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>{it.quantity}</td>
                          <td style={{ padding: '0.7rem 0.9rem', textAlign: 'right', fontWeight: 700 }}>{formatMoney(it.lineTotal, selectedOrder.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Financial Totals */}
              <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>{t('cart.subtotal')}:</span>
                  <span>{formatMoney(selectedOrder.subtotal, selectedOrder.currency)}</span>
                </div>
                {selectedOrder.voucherCode && (selectedOrder.discountAmount ?? 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--strength-text)', fontWeight: 700 }}>
                    <span>{t('checkout.discount')} ({selectedOrder.voucherCode}):</span>
                    <span>-{formatMoney(selectedOrder.discountAmount ?? 0, selectedOrder.currency)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>{t('cart.shippingFee')}:</span>
                  <span>{formatMoney(selectedOrder.shippingFee, selectedOrder.currency)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '0.5rem', marginTop: '0.25rem', fontWeight: 800, fontSize: '1.15rem' }}>
                  <span>{t('cart.total')}:</span>
                  <span style={{ color: 'var(--accent-primary)' }}>{formatMoney(selectedOrder.totalAmount, selectedOrder.currency)}</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                {selectedOrder.orderStatus === 'Pending' &&
                  (!selectedOrder.sellerOrders || selectedOrder.sellerOrders.every(s => s.orderStatus === 'Pending' || s.orderStatus === 'Cancelled')) && (
                  <button
                    type="button"
                    className="poke-btn poke-btn-sm"
                    style={{ backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' }}
                    onClick={() => {
                      setCancelError(null);
                      setCancelSubOrderTarget(null);
                      setCancelConfirmOpen(true);
                    }}
                    disabled={cancelling}
                  >
                    ✕ Hủy toàn bộ đơn hàng
                  </button>
                )}
              </div>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                onClick={() => setSelectedOrder(null)}
                disabled={cancelling}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL CONFIRMATION SUB-MODAL */}
      {cancelConfirmOpen && selectedOrder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1150,
            padding: '1rem'
          }}
        >
          <div className="poke-card" style={{ maxWidth: '460px', width: '100%', padding: '1.5rem', backgroundColor: 'var(--modal-bg)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-modal)' }}>
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--text-main)' }}>
              {cancelSubOrderTarget
                ? `⚠️ Xác nhận hủy kiện #${cancelSubOrderTarget.sellerOrderCode}`
                : `⚠️ Xác nhận hủy đơn #${selectedOrder.orderCode}`}
            </h3>
            <p style={{ margin: '0 0 0.85rem', fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {cancelSubOrderTarget
                ? `Chỉ hủy kiện hàng thuộc shop "${cancelSubOrderTarget.sellerNameSnapshot}" (đang Pending). Tồn kho sản phẩm trong kiện này sẽ được hoàn lại ngay và các kiện khác vẫn xử lý bình thường.`
                : 'Chỉ đơn hàng ở trạng thái Chờ xác nhận (Pending) mới có thể hủy. Số lượng sản phẩm sẽ được hoàn lại tồn kho ngay lập tức.'}
            </p>
            <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Lý do hủy (không bắt buộc):
              <textarea
                rows={3}
                maxLength={500}
                className="poke-input"
                style={{ width: '100%', marginTop: '0.35rem', padding: '0.5rem', borderRadius: '6px' }}
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="VD: Đổi địa chỉ nhận hàng, đặt nhầm kích cỡ..."
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                onClick={() => setCancelConfirmOpen(false)}
                disabled={cancelling}
              >
                Quay lại
              </button>
              <button
                type="button"
                className="poke-btn"
                style={{ backgroundColor: '#EF4444', color: '#FFFFFF' }}
                onClick={() => void handleConfirmCancel()}
                disabled={cancelling}
              >
                {cancelling ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VERIFIED PURCHASE REVIEW MODAL */}
      {reviewTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1160,
            padding: '1rem'
          }}
        >
          <form onSubmit={handleSubmitReview} className="poke-card" style={{ maxWidth: '480px', width: '100%', padding: '1.5rem', backgroundColor: 'var(--modal-bg)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-modal)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, color: 'var(--text-main)' }}>⭐ Đánh giá sản phẩm đã nhận</h3>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              <strong>{reviewTarget.productName}</strong> • Shop: {reviewTarget.shopName}
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>Số sao (1–5)</label>
              <select className="poke-input" style={{ width: '100%', padding: '0.5rem', borderRadius: '6px' }} value={reviewRating} onChange={e => setReviewRating(Number(e.target.value))}>
                <option value={5}>★★★★★ (5 - Rất hài lòng)</option>
                <option value={4}>★★★★☆ (4 - Hài lòng)</option>
                <option value={3}>★★★☆☆ (3 - Bình thường)</option>
                <option value={2}>★★☆☆☆ (2 - Không hài lòng)</option>
                <option value={1}>★☆☆☆☆ (1 - Tệ)</option>
              </select>
            </div>
            <input className="poke-input" style={{ width: '100%', padding: '0.5rem', borderRadius: '6px' }} value={reviewTitle} onChange={e => setReviewTitle(e.target.value)} placeholder="Tiêu đề ngắn (không bắt buộc)..." />
            <textarea className="poke-input" rows={3} required minLength={5} style={{ width: '100%', padding: '0.5rem', borderRadius: '6px' }} value={reviewComment} onChange={e => setReviewComment(e.target.value)} placeholder="Chia sẻ trải nghiệm sản phẩm (tối thiểu 5 ký tự)..." />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setReviewTarget(null)} disabled={reviewBusy}>Hủy</button>
              <button type="submit" className="poke-btn poke-btn-primary poke-btn-sm" disabled={reviewBusy}>{reviewBusy ? 'Đang gửi...' : 'Gửi đánh giá'}</button>
            </div>
          </form>
        </div>
      )}

      {activePaymentModal && (
        <PaymentSandboxModal
          transaction={activePaymentModal.tx}
          orderCode={activePaymentModal.orderCode}
          onClose={() => setActivePaymentModal(null)}
          onCompleted={async status => {
            showToast(
              status === 'Paid'
                ? `Thanh toán đơn #${activePaymentModal.orderCode} thành công!`
                : `Giao dịch #${activePaymentModal.orderCode} chưa hoàn tất.`,
              status === 'Paid' ? 'success' : 'error'
            );
            await loadOrders();
            if (selectedOrder && selectedOrder.orderCode === activePaymentModal.orderCode) {
              const refreshed = await userOrdersApi.getOrderDetail(selectedOrder.id);
              setSelectedOrder(refreshed);
            }
          }}
        />
      )}
    </div>
  );
};
