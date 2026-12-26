import React, { useState, useEffect } from 'react';
import type { User } from '../../types/auth';
import type {
  CartResponse,
  UserOrderResponse,
  PaymentMethod,
  PaymentMethodInfo,
  PaymentTransactionDto
} from '../../types/order';
import type { UserAddress, VoucherItem, VoucherPreviewResponse } from '../../types/ecommerce';
import {
  userOrdersApi,
  UserApiError,
  getUserErrorMessage,
  createIdempotencyKey
} from '../../services/userOrdersApi';
import { PaymentSandboxModal } from './PaymentSandboxModal';
import { ecommerceApi } from '../../services/ecommerceApi';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatMoney,
  formatVnDateTime,
  getOrderStatusBadge,
  getPaymentStatusBadge
} from '../../services/adminOrdersApi';

interface CheckoutPageProps {
  currentUser: User | null;
  cart: CartResponse | null;
  onOrderCreated: () => Promise<void>;
  onNavigateToOrders: () => void;
  onNavigateToStore: () => void;
  onOpenSignIn: () => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  currentUser,
  cart,
  onOrderCreated,
  onNavigateToOrders,
  onNavigateToStore,
  onOpenSignIn
}) => {
  const { t } = useI18n();
  const [recipientName, setRecipientName] = useState(
    () => currentUser?.username || ''
  );
  const [phoneNumber, setPhoneNumber] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [note, setNote] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => createIdempotencyKey());

  // Address Book state
  const [savedAddresses, setSavedAddresses] = useState<UserAddress[]>([]);
  const [saveAddressChecked, setSaveAddressChecked] = useState(false);

  // Voucher state
  const [availableVouchers, setAvailableVouchers] = useState<VoucherItem[]>([]);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherPreviewResponse | null>(null);
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherError, setVoucherError] = useState<string | null>(null);

  // Payment Method & Sandbox Modal state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodInfo[]>([
    { code: 'COD', name: 'Cash on Delivery (COD)', description: 'Pay with cash upon delivery.', isOnline: false, isSandbox: false, badge: 'Standard' },
    { code: 'VNPAY', name: 'VNPay QR / ATM Sandbox', description: 'Simulated VNPay QR & NCB card.', isOnline: true, isSandbox: true, badge: 'Sandbox' },
    { code: 'MOMO', name: 'MoMo E-Wallet Sandbox', description: 'Simulated MoMo QR / E-Wallet.', isOnline: true, isSandbox: true, badge: 'Sandbox' },
    { code: 'STRIPE', name: 'Stripe Card Sandbox', description: 'Simulated Visa/Mastercard 4242.', isOnline: true, isSandbox: true, badge: 'Sandbox' }
  ]);
  const [activePaymentTx, setActivePaymentTx] = useState<PaymentTransactionDto | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<UserOrderResponse | null>(null);
  const [wasReplay, setWasReplay] = useState(false);

  useEffect(() => {
    ecommerceApi.getAvailableVouchers()
      .then(v => setAvailableVouchers(v))
      .catch(() => {});

    userOrdersApi.getPaymentMethods()
      .then(m => { if (m && m.length > 0) setPaymentMethods(m); })
      .catch(() => {});

    if (!currentUser) return;
    ecommerceApi.getAddresses()
      .then(list => {
        setSavedAddresses(list);
        const def = list.find(a => a.isDefault) || list[0];
        if (def) {
          setRecipientName(prev => (prev && prev !== currentUser.username ? prev : def.recipientName));
          setPhoneNumber(prev => prev || def.phoneNumber);
          setShippingAddress(prev => prev || def.shippingAddress);
        }
      })
      .catch(() => {});
  }, [currentUser]);

  const applyVoucherCode = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    setVoucherBusy(true);
    setVoucherError(null);
    try {
      const preview = await ecommerceApi.previewVoucher(clean);
      setAppliedVoucher(preview);
      setVoucherInput(preview.voucher.code);
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherError(err instanceof Error ? err.message : 'Invalid voucher code.');
    } finally {
      setVoucherBusy(false);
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
        <h2 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Đăng nhập để thanh toán</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '0 0 1.5rem' }}>
          Vui lòng đăng nhập tài khoản PokémonLife để tiến hành đặt hàng.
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

  // Order Confirmation Screen after successful checkout
  if (placedOrder) {
    const oBadge = getOrderStatusBadge(placedOrder.orderStatus);
    const pBadge = getPaymentStatusBadge(placedOrder.paymentStatus);

    return (
      <div style={{ maxWidth: '820px', margin: '1.5rem auto 3rem', padding: '0 1rem' }}>
        <div
          className="poke-card"
          style={{
            padding: '2rem',
            borderRadius: 'var(--radius-lg)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.5rem'
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🎉</div>
            <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800, color: 'var(--badge-delivered-text)' }}>
              Đặt hàng thành công!
            </h1>
            <p style={{ margin: '0.4rem 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Mã đơn hàng của bạn là <strong style={{ color: 'var(--accent-primary)' }}>#{placedOrder.orderCode}</strong>
              {wasReplay && ' (Đã khôi phục từ yêu cầu đặt hàng trước đó)'}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '1rem',
              backgroundColor: 'var(--well-bg)',
              padding: '1rem 1.25rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              fontSize: '0.88rem'
            }}
          >
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem', textTransform: 'uppercase', fontSize: '0.75rem' }}>
                Thông tin giao hàng
              </div>
              <div><strong>Người nhận:</strong> {placedOrder.recipientName}</div>
              <div><strong>SĐT:</strong> {placedOrder.phoneNumber}</div>
              <div><strong>Địa chỉ:</strong> {placedOrder.shippingAddress}</div>
              {placedOrder.note && <div><strong>Ghi chú:</strong> {placedOrder.note}</div>}
            </div>

            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem', textTransform: 'uppercase', fontSize: '0.75rem' }}>
                Trạng thái & Thanh toán
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                <span style={{
                  fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
                  backgroundColor: oBadge.bg, color: oBadge.text, border: `1px solid ${oBadge.border}`
                }}>
                  {oBadge.label}
                </span>
                <span style={{
                  fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
                  backgroundColor: pBadge.bg, color: pBadge.text, border: `1px solid ${pBadge.border}`
                }}>
                  {pBadge.label}
                </span>
              </div>
              <div><strong>Phương thức:</strong> {placedOrder.paymentMethod} {placedOrder.paymentMethod === 'COD' ? '(Thanh toán khi nhận hàng)' : '(Online Sandbox)'}</div>
              <div><strong>Thời gian đặt:</strong> {formatVnDateTime(placedOrder.createdAt)}</div>
            </div>
          </div>

          {placedOrder.paymentMethod !== 'COD' && placedOrder.paymentStatus === 'Pending' && placedOrder.orderStatus !== 'Cancelled' && (
            <div
              style={{
                padding: '1rem 1.25rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--well-bg)',
                border: '1px solid var(--accent-primary)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}
            >
              <div>
                <strong style={{ color: 'var(--text-main)' }}>💳 Hoàn tất thanh toán qua {placedOrder.paymentMethod} Sandbox</strong>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Đơn hàng đã được giữ hàng thành công. Mở cổng thanh toán mô phỏng để xác nhận thanh toán ngay.
                </div>
              </div>
              <button
                type="button"
                className="poke-btn poke-btn-primary poke-btn-sm"
                onClick={async () => {
                  try {
                    const session = placedOrder.latestPaymentTransaction && placedOrder.latestPaymentTransaction.status === 'Pending'
                      ? placedOrder.latestPaymentTransaction
                      : await userOrdersApi.createOrGetOrderPaymentSession(placedOrder.id, placedOrder.paymentMethod);
                    setActivePaymentTx(session);
                  } catch (err) {
                    setError(getUserErrorMessage(err));
                  }
                }}
              >
                {t('orders.payNow')}
              </button>
            </div>
          )}

          {/* Seller Sub-orders or Items Snapshot */}
          {placedOrder.sellerOrders && placedOrder.sellerOrders.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                Đơn hàng được tách thành {placedOrder.sellerOrders.length} kiện theo từng nhà bán (phí ship tính riêng):
              </div>
              {placedOrder.sellerOrders.map(sub => (
                <div key={sub.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflowX: 'auto' }}>
                  <div style={{ padding: '0.65rem 1rem', backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.84rem' }}>
                    <div>
                      <strong>{sub.sourceType === 'Official' ? '🏢' : '🏪'} {sub.sellerNameSnapshot}</strong>
                      <span style={{ marginLeft: '0.5rem', color: 'var(--text-secondary)' }}>#{sub.sellerOrderCode}</span>
                    </div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Tạm tính: <strong>{formatMoney(sub.subtotal, placedOrder.currency)}</strong> • Ship: <strong>{sub.shippingFee === 0 ? 'MIỄN PHÍ' : formatMoney(sub.shippingFee, placedOrder.currency)}</strong> • Tổng kiện: <strong style={{ color: 'var(--accent-primary)' }}>{formatMoney(sub.totalAmount, placedOrder.currency)}</strong>
                    </div>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem', textAlign: 'left' }}>
                    <tbody>
                      {sub.items.map(item => (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '0.6rem 1rem', fontWeight: 600 }}>{item.productName}</td>
                          <td style={{ padding: '0.6rem 1rem', color: 'var(--text-secondary)' }}>{item.selectedSize || '—'}</td>
                          <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{formatMoney(item.unitPrice, placedOrder.currency)}</td>
                          <td style={{ padding: '0.6rem 1rem', textAlign: 'center', fontWeight: 700 }}>{item.quantity}</td>
                          <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: 700 }}>{formatMoney(item.lineTotal, placedOrder.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '0.7rem 1rem' }}>Sản phẩm</th>
                    <th style={{ padding: '0.7rem 1rem' }}>Kích cỡ</th>
                    <th style={{ padding: '0.7rem 1rem', textAlign: 'right' }}>Đơn giá</th>
                    <th style={{ padding: '0.7rem 1rem', textAlign: 'center' }}>SL</th>
                    <th style={{ padding: '0.7rem 1rem', textAlign: 'right' }}>Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {placedOrder.items.map(item => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.7rem 1rem', fontWeight: 600 }}>{item.productName}</td>
                      <td style={{ padding: '0.7rem 1rem', color: 'var(--text-secondary)' }}>{item.selectedSize || '—'}</td>
                      <td style={{ padding: '0.7rem 1rem', textAlign: 'right' }}>{formatMoney(item.unitPrice, placedOrder.currency)}</td>
                      <td style={{ padding: '0.7rem 1rem', textAlign: 'center', fontWeight: 700 }}>{item.quantity}</td>
                      <td style={{ padding: '0.7rem 1rem', textAlign: 'right', fontWeight: 700 }}>{formatMoney(item.lineTotal, placedOrder.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', fontSize: '0.92rem' }}>
            <div style={{ color: 'var(--text-secondary)' }}>Tạm tính: <strong>{formatMoney(placedOrder.subtotal, placedOrder.currency)}</strong></div>
            <div style={{ color: 'var(--text-secondary)' }}>Phí vận chuyển: <strong>{formatMoney(placedOrder.shippingFee, placedOrder.currency)}</strong></div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '4px' }}>
              Tổng thanh toán: {formatMoney(placedOrder.totalAmount, placedOrder.currency)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', paddingTop: '0.5rem' }}>
            <button type="button" className="poke-btn poke-btn-secondary" onClick={onNavigateToStore}>
              Tiếp tục mua sắm
            </button>
            <button type="button" className="poke-btn poke-btn-primary" onClick={onNavigateToOrders}>
              📦 Xem đơn hàng của tôi
            </button>
          </div>
        </div>

        {activePaymentTx && (
          <PaymentSandboxModal
            transaction={activePaymentTx}
            orderCode={placedOrder.orderCode}
            onClose={() => setActivePaymentTx(null)}
            onCompleted={async () => {
              const refreshed = await userOrdersApi.getOrderDetail(placedOrder.id);
              setPlacedOrder(refreshed);
              await onOrderCreated();
            }}
          />
        )}
      </div>
    );
  }

  const items = cart?.items ?? [];
  const currency = cart?.currency ?? 'USD';

  if (items.length === 0) {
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
        <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🛒</div>
        <h2 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Giỏ hàng của bạn đang trống</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '0 0 1.5rem' }}>
          Hãy chọn thêm sản phẩm vào giỏ trước khi tiến hành thanh toán.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button type="button" className="poke-btn poke-btn-primary" onClick={onNavigateToStore}>
            Khám phá cửa hàng
          </button>
          <button type="button" className="poke-btn poke-btn-secondary" onClick={onNavigateToOrders}>
            Xem đơn đã đặt
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = recipientName.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanAddress = shippingAddress.trim();

    if (cleanName.length < 2 || cleanName.length > 100) {
      setError('Họ tên người nhận phải từ 2 đến 100 ký tự.');
      return;
    }
    if (!/^[0-9+\-\s()]{8,25}$/.test(cleanPhone)) {
      setError('Số điện thoại không hợp lệ (cần ít nhất 8 chữ số, tối đa 25 ký tự).');
      return;
    }
    if (cleanAddress.length < 5 || cleanAddress.length > 500) {
      setError('Địa chỉ giao hàng phải từ 5 đến 500 ký tự.');
      return;
    }

    setSubmitting(true);
    try {
      if (saveAddressChecked && currentUser) {
        try {
          await ecommerceApi.createAddress({
            label: savedAddresses.length === 0 ? 'Home' : `Address #${savedAddresses.length + 1}`,
            recipientName: cleanName,
            phoneNumber: cleanPhone,
            shippingAddress: cleanAddress,
            isDefault: savedAddresses.length === 0
          });
        } catch {
          // Non-blocking: address save limit or duplicate does not block checkout
        }
      }

      const { order, isReplay } = await userOrdersApi.checkout({
        recipientName: cleanName,
        phoneNumber: cleanPhone,
        shippingAddress: cleanAddress,
        note: note.trim() ? note.trim() : null,
        paymentMethod,
        idempotencyKey,
        voucherCode: appliedVoucher?.voucher.code || null
      });

      setPlacedOrder(order);
      setWasReplay(isReplay);
      setIdempotencyKey(createIdempotencyKey());
      if (order.paymentMethod !== 'COD' && order.paymentStatus === 'Pending' && order.latestPaymentTransaction) {
        setActivePaymentTx(order.latestPaymentTransaction);
      }
      await onOrderCreated();
    } catch (err: unknown) {
      if (err instanceof UserApiError && err.status === 422) {
        // Key was previously used with different details: issue a fresh key for the edited payload
        setIdempotencyKey(createIdempotencyKey());
      }
      setError(getUserErrorMessage(err, 'Không thể tạo đơn hàng. Vui lòng kiểm tra lại thông tin hoặc tồn kho.'));
      // Refresh cart in case stock changed during checkout attempt
      void onOrderCreated();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', padding: '1.5rem 1rem 3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {t('checkout.title')}
          </h1>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {t('checkout.subtitle')}
          </p>
        </div>
        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={onNavigateToStore}>
          {t('checkout.backToStore')}
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: '0.9rem 1.2rem',
            backgroundColor: 'var(--weakness-bg)',
            border: '1px solid var(--weakness-border)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--weakness-text)',
            fontSize: '0.9rem',
            fontWeight: 600,
            marginBottom: '1.25rem'
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {!cart?.canCheckout && (
        <div
          style={{
            padding: '0.9rem 1.2rem',
            backgroundColor: 'var(--weakness-bg)',
            border: '1px solid var(--weakness-border)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--weakness-text)',
            fontSize: '0.9rem',
            fontWeight: 600,
            marginBottom: '1.25rem'
          }}
        >
          ⚠️ Một số sản phẩm trong giỏ hàng hiện không đủ tồn kho hoặc đã ngừng bán. Vui lòng mở Giỏ hàng để điều chỉnh trước khi đặt.
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        {/* Left: Shipping Form */}
        <form
          onSubmit={handleSubmit}
          className="poke-card"
          style={{ padding: '1.5rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {t('checkout.savedAddresses')}
          </h2>

          {savedAddresses.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {savedAddresses.map(addr => (
                <button
                  key={addr.id}
                  type="button"
                  className="pb-mini-btn"
                  style={{
                    padding: '0.38rem 0.65rem',
                    fontSize: '0.76rem',
                    borderColor: shippingAddress === addr.shippingAddress ? 'var(--accent-primary)' : undefined,
                    color: shippingAddress === addr.shippingAddress ? 'var(--accent-primary)' : undefined
                  }}
                  onClick={() => {
                    setRecipientName(addr.recipientName);
                    setPhoneNumber(addr.phoneNumber);
                    setShippingAddress(addr.shippingAddress);
                  }}
                >
                  {addr.isDefault ? '★ ' : ''}{addr.label}: {addr.recipientName}
                </button>
              ))}
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              {t('checkout.recipient')}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              className="poke-input"
              style={{ width: '100%', padding: '0.6rem 0.85rem', borderRadius: '6px' }}
              placeholder="VD: Ash Ketchum"
              value={recipientName}
              onChange={e => setRecipientName(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              Số điện thoại liên hệ *
            </label>
            <input
              type="tel"
              required
              minLength={8}
              maxLength={25}
              className="poke-input"
              style={{ width: '100%', padding: '0.6rem 0.85rem', borderRadius: '6px' }}
              placeholder="VD: 0912345678"
              value={phoneNumber}
              onChange={e => setPhoneNumber(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              Địa chỉ nhận hàng *
            </label>
            <textarea
              required
              minLength={5}
              maxLength={500}
              rows={3}
              className="poke-input"
              style={{ width: '100%', padding: '0.6rem 0.85rem', borderRadius: '6px', resize: 'vertical' }}
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố..."
              value={shippingAddress}
              onChange={e => setShippingAddress(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              Ghi chú đơn hàng (không bắt buộc)
            </label>
            <textarea
              maxLength={1000}
              rows={2}
              className="poke-input"
              style={{ width: '100%', padding: '0.6rem 0.85rem', borderRadius: '6px', resize: 'vertical' }}
              placeholder="VD: Giao giờ hành chính, gọi trước khi giao..."
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', cursor: 'pointer' }}>
            <input type="checkbox" checked={saveAddressChecked} onChange={e => setSaveAddressChecked(e.target.checked)} />
            {t('checkout.saveAddressOption')}
          </label>

          {/* Voucher Picker & Input */}
          <div style={{ padding: '0.85rem 1rem', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>{t('checkout.voucherSection')}</strong>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                type="text"
                className="poke-input"
                style={{ flex: 1, padding: '0.45rem 0.7rem', borderRadius: '6px', fontFamily: 'monospace' }}
                placeholder={t('checkout.voucherPlaceholder')}
                value={voucherInput}
                onChange={e => setVoucherInput(e.target.value.toUpperCase())}
              />
              {appliedVoucher ? (
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  onClick={() => { setAppliedVoucher(null); setVoucherInput(''); setVoucherError(null); }}
                >
                  {t('checkout.removeVoucher')}
                </button>
              ) : (
                <button
                  type="button"
                  className="poke-btn poke-btn-primary poke-btn-sm"
                  disabled={voucherBusy || !voucherInput.trim()}
                  onClick={() => void applyVoucherCode(voucherInput)}
                >
                  {voucherBusy ? '...' : t('checkout.applyVoucher')}
                </button>
              )}
            </div>
            {voucherError && (
              <div style={{ fontSize: '0.78rem', color: 'var(--weakness-text)', fontWeight: 700 }}>⚠️ {voucherError}</div>
            )}
            {appliedVoucher && (
              <div style={{ fontSize: '0.8rem', color: 'var(--strength-text)', fontWeight: 700 }}>
                ✓ {appliedVoucher.voucher.code}: -{formatMoney(appliedVoucher.discountAmount, currency)} ({appliedVoucher.voucher.title})
              </div>
            )}
            {availableVouchers.length > 0 && !appliedVoucher && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '2px' }}>
                {availableVouchers.slice(0, 4).map(v => (
                  <button
                    key={v.id}
                    type="button"
                    className="pb-mini-btn"
                    onClick={() => void applyVoucherCode(v.code)}
                    title={v.description || v.title}
                  >
                    🎟️ {v.code} ({v.discountType === 'Percent' ? `${v.discountValue}%` : `$${v.discountValue}`})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Payment Method Box */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>{t('checkout.paymentMethod')}</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.55rem' }}>
              {paymentMethods.map(pm => {
                const selected = paymentMethod === pm.code;
                const icon = pm.code === 'COD' ? '💵' : pm.code === 'VNPAY' ? '🏦' : pm.code === 'MOMO' ? '📱' : '💳';
                return (
                  <button
                    key={pm.code}
                    type="button"
                    onClick={() => setPaymentMethod(pm.code)}
                    style={{
                      textAlign: 'left',
                      padding: '0.7rem 0.85rem',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: selected ? 'var(--well-bg)' : 'var(--card-bg)',
                      border: selected ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--text-main)' }}>
                        {icon} {pm.name}
                      </span>
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: pm.isSandbox ? 'rgba(99, 91, 255, 0.14)' : 'rgba(16, 185, 129, 0.14)',
                          color: pm.isSandbox ? '#635BFF' : '#059669'
                        }}
                      >
                        {pm.badge}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      {pm.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="poke-btn poke-btn-primary"
            style={{ width: '100%', padding: '0.9rem', fontSize: '1rem', fontWeight: 800, marginTop: '0.25rem' }}
            disabled={submitting || !cart?.canCheckout}
          >
            {submitting
              ? t('checkout.placingOrder')
              : `${paymentMethod === 'COD' ? t('checkout.placeOrderCod') : t('checkout.placeOrderOnline')} (${formatMoney(appliedVoucher ? appliedVoucher.finalTotal : (cart?.totalAmount ?? 0), currency)})`}
          </button>
        </form>

        {/* Right: Order Summary */}
        <div
          className="poke-card"
          style={{ padding: '1.5rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {t('checkout.orderSummary')} ({cart?.totalItemCount ?? 0})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '420px', overflowY: 'auto' }}>
            {(cart?.sellerGroups && cart.sellerGroups.length > 0
              ? cart.sellerGroups
              : [{
                  sellerId: null,
                  sourceType: 'Official',
                  sellerName: 'PokémonLife Official Store',
                  sellerSlug: null,
                  itemCount: cart?.totalItemCount ?? 0,
                  subtotal: cart?.subtotal ?? 0,
                  shippingFee: cart?.shippingFee ?? 0,
                  freeShippingThreshold: cart?.freeShippingThreshold ?? 50,
                  isFreeShippingUnlocked: cart?.isFreeShippingUnlocked ?? false,
                  amountNeededForFreeShipping: cart?.amountNeededForFreeShipping ?? 0,
                  totalAmount: cart?.totalAmount ?? 0,
                  items
                }]
            ).map((group, gIdx) => (
              <div key={`${group.sellerId ?? 'official'}-${gIdx}`} style={{ padding: '0.7rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', borderBottom: '1px dashed var(--border-color)', paddingBottom: '0.35rem' }}>
                  <strong>{group.sourceType === 'Official' ? '🏢' : '🏪'} {group.sellerName}</strong>
                  <span style={{ color: group.isFreeShippingUnlocked ? 'var(--badge-delivered-text)' : 'var(--text-secondary)', fontWeight: 700 }}>
                    Phí ship: {group.isFreeShippingUnlocked ? 'MIỄN PHÍ' : formatMoney(group.shippingFee, currency)}
                  </span>
                </div>
                {group.items.map(item => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      alignItems: 'center',
                      padding: '0.55rem',
                      backgroundColor: 'var(--well-bg)',
                      borderRadius: '8px',
                      border: (!item.isAvailable || !item.isStockSufficient) ? '1px solid var(--weakness-border)' : '1px solid var(--border-color)'
                    }}
                  >
                    {item.image ? (
                      <img src={item.image} alt={item.title} style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px' }} />
                    ) : (
                      <div style={{ width: '44px', height: '44px', borderRadius: '6px', backgroundColor: 'var(--card-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🛍️</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        {item.customDesignSnapshot
                          ? `✨ Custom Card (${item.customDesignSnapshot.templateId}): ${item.selectedSize || 'Standard'}${item.customFinish ? ` • ${item.customFinish}` : ''} • `
                          : (item.selectedSize ? `Size/Mẫu: ${item.selectedSize} • ` : '')}SL: {item.quantity}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                      {formatMoney(item.itemTotal, currency)}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>{t('cart.subtotal')}:</span>
              <span>{formatMoney(cart?.subtotal ?? 0, currency)}</span>
            </div>
            {appliedVoucher && appliedVoucher.discountAmount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--strength-text)', fontWeight: 700 }}>
                <span>{t('checkout.discount')} ({appliedVoucher.voucher.code}):</span>
                <span>-{formatMoney(appliedVoucher.discountAmount, currency)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>{t('cart.shippingFee')}:</span>
              <span style={{ color: cart?.isFreeShippingUnlocked ? 'var(--badge-delivered-text)' : 'inherit', fontWeight: cart?.isFreeShippingUnlocked ? 700 : 400 }}>
                {cart?.isFreeShippingUnlocked ? t('cart.free') : formatMoney(cart?.shippingFee ?? 0, currency)}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--border-color)', paddingTop: '0.65rem', marginTop: '0.25rem', fontSize: '1.15rem', fontWeight: 800 }}>
              <span style={{ color: 'var(--text-main)' }}>{t('cart.total')}:</span>
              <span style={{ color: 'var(--accent-primary)' }}>{formatMoney(appliedVoucher ? appliedVoucher.finalTotal : (cart?.totalAmount ?? 0), currency)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
