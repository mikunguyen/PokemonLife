import React from 'react';
import type { CartResponse } from '../../types/order';
import { formatMoney } from '../../services/adminOrdersApi';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  cart: CartResponse | null;
  loading: boolean;
  mutating: boolean;
  error: string | null;
  onUpdateQty: (cartItemId: number, newQty: number) => Promise<void>;
  onRemoveItem: (cartItemId: number) => Promise<void>;
  onClearCart: () => Promise<void>;
  onProceedToCheckout: () => void;
  onOpenSignIn: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  isAuthenticated,
  cart,
  loading,
  mutating,
  error,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onProceedToCheckout,
  onOpenSignIn
}) => {
  if (!isOpen) return null;

  const items = cart?.items ?? [];
  const currency = cart?.currency ?? 'USD';
  const totalCount = cart?.totalItemCount ?? 0;
  const subtotal = cart?.subtotal ?? 0;
  const shippingAmount = cart?.shippingFee ?? 0;
  const freeShippingThreshold = cart?.freeShippingThreshold ?? 50;
  const freeShippingMet = cart?.isFreeShippingUnlocked ?? false;
  const amountNeeded = cart?.amountNeededForFreeShipping ?? 0;
  const finalTotal = cart?.totalAmount ?? 0;
  const canCheckout = cart?.canCheckout ?? false;

  const progressPct = freeShippingThreshold > 0
    ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
    : 100;

  return (
    <div className="poke-modal-overlay" onClick={onClose}>
      <div
        className="poke-cart-drawer"
        onClick={e => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid var(--border-color)',
          paddingBottom: '1rem',
          marginBottom: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-main)', fontWeight: 800 }}>
              Giỏ hàng ({totalCount})
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isAuthenticated && items.length > 0 && (
              <button
                type="button"
                className="poke-btn poke-btn-secondary poke-btn-sm"
                style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                disabled={mutating}
                onClick={() => void onClearCart()}
                title="Xóa toàn bộ giỏ hàng"
              >
                Xóa tất cả
              </button>
            )}
            <button className="poke-modal-close" style={{ position: 'static' }} onClick={onClose} aria-label="Close cart">&times;</button>
          </div>
        </div>

        {/* Error notice */}
        {error && (
          <div style={{
            backgroundColor: 'var(--weakness-bg)',
            border: '1px solid var(--weakness-border)',
            color: 'var(--weakness-text)',
            padding: '0.65rem 0.85rem',
            borderRadius: '6px',
            fontSize: '0.82rem',
            fontWeight: 600,
            marginBottom: '0.75rem'
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Free Shipping Progress (Computed by Backend per SellerOrder) */}
        {isAuthenticated && subtotal > 0 && (!cart?.sellerGroups || cart.sellerGroups.length <= 1) && (
          <div style={{
            backgroundColor: 'var(--well-bg)',
            padding: '0.65rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--border-color)',
            marginBottom: '1rem',
            fontSize: '0.78rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span>
                {freeShippingMet
                  ? '🎉 Đã mở khóa miễn phí vận chuyển!'
                  : `Mua thêm ${formatMoney(amountNeeded, currency)} để được miễn phí ship`}
              </span>
              <strong style={{ color: 'var(--accent-primary)' }}>{progressPct}%</strong>
            </div>
            <div style={{ height: '5px', backgroundColor: 'var(--border-color)', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${progressPct}%`,
                backgroundColor: freeShippingMet ? '#10B981' : 'var(--accent-primary)',
                transition: 'width 0.3s ease'
              }} />
            </div>
          </div>
        )}
        {isAuthenticated && cart?.sellerGroups && cart.sellerGroups.length > 1 && (
          <div style={{
            backgroundColor: 'var(--info-bg)',
            padding: '0.6rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid var(--info-border)',
            marginBottom: '1rem',
            fontSize: '0.78rem',
            color: 'var(--text-main)'
          }}>
            📦 Giỏ hàng gồm <strong>{cart.sellerGroups.length}</strong> người bán — đơn hàng sẽ tách thành {cart.sellerGroups.length} kiện riêng với phí vận chuyển tính riêng cho từng shop.
          </div>
        )}

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
          {!isAuthenticated ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🔐</div>
              <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-main)', marginBottom: '0.4rem' }}>
                Đăng nhập để sử dụng Giỏ hàng
              </div>
              <p style={{ fontSize: '0.85rem', margin: '0 0 1.25rem', lineHeight: 1.5 }}>
                Giỏ hàng được lưu trữ an toàn theo tài khoản của bạn để giữ nguyên sản phẩm khi đăng xuất hoặc đổi thiết bị.
              </p>
              <button
                type="button"
                className="poke-btn poke-btn-primary"
                onClick={() => {
                  onClose();
                  onOpenSignIn();
                }}
              >
                Đăng nhập / Đăng ký
              </button>
            </div>
          ) : loading && items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>⏳</div>
              <div style={{ fontWeight: 600 }}>Đang tải giỏ hàng...</div>
            </div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--text-secondary)' }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: '0 auto 1rem', display: 'block', color: 'var(--text-muted)' }}><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                Giỏ hàng đang trống
              </div>
              <p style={{ fontSize: '0.85rem', margin: '0 0 1.5rem' }}>
                Hãy khám phá áo hoodie, mô hình và phụ kiện Pokémon chính hãng!
              </p>
              <button
                type="button"
                className="poke-btn poke-btn-primary poke-btn-sm"
                onClick={onClose}
              >
                Tiếp tục mua sắm
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {(cart?.sellerGroups && cart.sellerGroups.length > 0
                ? cart.sellerGroups
                : [{
                    sellerId: null,
                    sourceType: 'Official',
                    sellerName: 'PokémonLife Official Store',
                    sellerSlug: null,
                    itemCount: totalCount,
                    subtotal,
                    shippingFee: shippingAmount,
                    freeShippingThreshold,
                    isFreeShippingUnlocked: freeShippingMet,
                    amountNeededForFreeShipping: amountNeeded,
                    totalAmount: finalTotal,
                    items
                  }]
              ).map((group, gIdx) => (
                <div key={`${group.sellerId ?? 'official'}-${gIdx}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', padding: '0.65rem', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', paddingBottom: '0.35rem', borderBottom: '1px dashed var(--border-color)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      <span>{group.sourceType === 'Official' ? '🏢' : '🏪'}</span>
                      <span>{group.sellerName}</span>
                    </div>
                    <span style={{ fontWeight: 700, color: group.isFreeShippingUnlocked ? 'var(--badge-delivered-text)' : 'var(--text-secondary)' }}>
                      Ship: {group.subtotal === 0 ? '—' : (group.isFreeShippingUnlocked ? 'MIỄN PHÍ' : formatMoney(group.shippingFee, currency))}
                    </span>
                  </div>

                  {group.items.map(item => {
                    const hasIssue = !item.isAvailable || !item.isStockSufficient;
                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.5rem',
                          backgroundColor: 'var(--well-bg)',
                          padding: '0.65rem',
                          borderRadius: '8px',
                          border: hasIssue ? '1px solid var(--weakness-border)' : '1px solid var(--border-color)'
                        }}
                      >
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.title}
                              style={{ width: '54px', height: '54px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0 }}
                            />
                          ) : (
                            <div style={{
                              width: '54px',
                              height: '54px',
                              borderRadius: '6px',
                              backgroundColor: 'var(--card-bg)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.3rem',
                              flexShrink: 0
                            }}>
                              🛍️
                            </div>
                          )}

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              color: 'var(--text-main)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}>
                              {item.title}
                            </div>

                            {item.selectedSize && (
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '2px 0' }}>
                                {item.customDesignSnapshot
                                  ? <>✨ Custom Card: <strong>{item.customDesignSnapshot.cardName}</strong> ({item.selectedSize}{item.customFinish ? ` • ${item.customFinish}` : ''})</>
                                  : <>Kích cỡ/Mẫu: <strong>{item.selectedSize}</strong></>}
                              </div>
                            )}

                            <div style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', fontWeight: 800 }}>
                              {formatMoney(item.price, currency)} × {item.quantity} = {formatMoney(item.itemTotal, currency)}
                            </div>
                          </div>

                          {/* Quantity Stepper */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                            <button
                              type="button"
                              className="poke-btn poke-btn-secondary poke-btn-sm"
                              style={{ padding: '2px 8px', fontSize: '0.8rem' }}
                              disabled={mutating}
                              onClick={() => void onUpdateQty(item.id, item.quantity - 1)}
                              aria-label="Giảm số lượng"
                            >
                              -
                            </button>
                            <span style={{ fontSize: '0.85rem', fontWeight: 700, minWidth: '20px', textAlign: 'center' }}>
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              className="poke-btn poke-btn-secondary poke-btn-sm"
                              style={{ padding: '2px 8px', fontSize: '0.8rem' }}
                              disabled={mutating || !item.isAvailable || item.quantity >= item.availableStock}
                              onClick={() => void onUpdateQty(item.id, item.quantity + 1)}
                              aria-label="Tăng số lượng"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              disabled={mutating}
                              onClick={() => void onRemoveItem(item.id)}
                              title="Xóa sản phẩm"
                              aria-label="Xóa sản phẩm"
                              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px 6px', marginLeft: '2px' }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                          </div>
                        </div>

                        {hasIssue && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--weakness-text)', fontWeight: 600 }}>
                            {!item.isAvailable
                              ? '⚠️ Sản phẩm hiện đã ngừng bán hoặc hết hàng. Vui lòng xóa khỏi giỏ.'
                              : `⚠️ Tồn kho chỉ còn ${item.availableStock} sản phẩm. Vui lòng giảm số lượng.`}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Drawer Footer with Backend-Calculated Subtotal & Checkout */}
        {isAuthenticated && items.length > 0 && (
          <div style={{
            borderTop: '1px solid var(--border-color)',
            paddingTop: '1rem',
            marginTop: '1rem'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Tạm tính (Subtotal)</span>
                <span>{formatMoney(subtotal, currency)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Phí vận chuyển (Server tính)</span>
                <span style={{ color: freeShippingMet ? 'var(--badge-delivered-text)' : 'inherit', fontWeight: freeShippingMet ? 700 : 400 }}>
                  {freeShippingMet ? 'MIỄN PHÍ' : formatMoney(shippingAmount, currency)}
                </span>
              </div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: '6px',
                borderTop: '1px dashed var(--border-color)',
                fontSize: '1.1rem',
                fontWeight: 800,
                color: 'var(--text-main)'
              }}>
                <span>Tổng cộng:</span>
                <span style={{ color: 'var(--accent-primary)' }}>{formatMoney(finalTotal, currency)}</span>
              </div>
            </div>

            {!canCheckout && (
              <div style={{ fontSize: '0.76rem', color: 'var(--weakness-text)', marginBottom: '0.5rem', fontWeight: 600 }}>
                ⚠️ Vui lòng xử lý các sản phẩm không đủ tồn kho trước khi đặt hàng.
              </div>
            )}

            <button
              type="button"
              className="poke-btn poke-btn-primary"
              style={{ width: '100%', padding: '0.85rem', fontSize: '0.95rem', opacity: !canCheckout || mutating ? 0.6 : 1 }}
              disabled={!canCheckout || mutating}
              onClick={() => {
                onClose();
                onProceedToCheckout();
              }}
            >
              Tiến hành đặt hàng ({formatMoney(finalTotal, currency)}) &rarr;
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
