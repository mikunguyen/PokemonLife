import React, { useState, useEffect, useCallback } from 'react';
import type { SellerOrderForSeller, SellerOrdersListResponse } from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import {
  formatMoney,
  formatVnDateTime,
  getOrderStatusBadge,
  getPaymentStatusBadge
} from '../../services/adminOrdersApi';

interface SellerOrdersPanelProps {
  onSummaryChange?: (summary: SellerOrdersListResponse['summary']) => void;
}

export const SellerOrdersPanel: React.FC<SellerOrdersPanelProps> = ({ onSummaryChange }) => {
  const [data, setData] = useState<SellerOrdersListResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<SellerOrderForSeller | null>(null);
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shippingNote, setShippingNote] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 4000);
  };

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketplaceApi.sellerGetOrders({
        orderStatus: statusFilter,
        search,
        pageSize: 40
      });
      setData(res);
      onSummaryChange?.(res.summary);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load seller orders.', false);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, onSummaryChange]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openOrderModal = (so: SellerOrderForSeller) => {
    setSelectedOrder(so);
    setCarrierName(so.carrierName || '');
    setTrackingNumber(so.trackingNumber || '');
    setShippingNote(so.shippingNote || '');
    setCancelReason('');
  };

  const handleTransition = async (status: 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled') => {
    if (!selectedOrder) return;
    if (status === 'Cancelled' && cancelReason.trim().length < 5) {
      showToast('Please provide a cancellation reason (at least 5 characters).', false);
      return;
    }

    setBusy(true);
    try {
      const updated = await marketplaceApi.sellerUpdateOrderStatus(selectedOrder.id, {
        status,
        reason: status === 'Cancelled' ? cancelReason.trim() : undefined,
        carrierName: carrierName.trim() || undefined,
        trackingNumber: trackingNumber.trim() || undefined,
        shippingNote: shippingNote.trim() || undefined
      });
      setSelectedOrder(updated);
      showToast(`Sub-order #${updated.sellerOrderCode} updated to ${status}.`, true);
      await loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Order status update failed.', false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {toast && (
        <div style={{
          padding: '0.8rem 1.1rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: toast.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
          color: toast.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
          border: `1px solid ${toast.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
          fontWeight: 600
        }}>
          {toast.text}
        </div>
      )}

      <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
        {data?.summary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
            {[
              { label: 'Total Orders', value: data.summary.total },
              { label: 'Pending', value: data.summary.pending },
              { label: 'Confirmed', value: data.summary.confirmed },
              { label: 'Shipped', value: data.summary.shipped },
              { label: 'Delivered', value: data.summary.delivered },
              { label: 'Cancelled', value: data.summary.cancelled }
            ].map(card => (
              <div key={card.label} style={{ padding: '0.7rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>{card.label}</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>{card.value}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <input
            className="poke-search-input"
            style={{ paddingLeft: '0.75rem', maxWidth: '300px' }}
            placeholder="Search order code, recipient, phone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            className="poke-search-input"
            style={{ paddingLeft: '0.75rem', maxWidth: '180px' }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Shipped">Shipped</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading seller orders...</div>
        ) : !data || data.orders.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No seller orders match your filter.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '0.6rem' }}>Sub-Order</th>
                  <th style={{ padding: '0.6rem' }}>Recipient</th>
                  <th style={{ padding: '0.6rem' }}>Items</th>
                  <th style={{ padding: '0.6rem' }}>Totals (w/ Ship)</th>
                  <th style={{ padding: '0.6rem' }}>Status</th>
                  <th style={{ padding: '0.6rem' }}>Created</th>
                  <th style={{ padding: '0.6rem', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map(so => {
                  const ob = getOrderStatusBadge(so.orderStatus);
                  const pb = getPaymentStatusBadge(so.paymentStatus);
                  return (
                    <tr key={so.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 800, color: 'var(--accent-primary)' }}>#{so.sellerOrderCode}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Parent: #{so.parentOrderCode}</div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{so.recipientName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{so.phoneNumber}</div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                          {so.items[0]?.productName || 'Order Item'}{so.items.length > 1 ? ` +${so.items.length - 1}` : ''}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Qty: {so.items.reduce((acc, i) => acc + i.quantity, 0)}
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ fontWeight: 800, color: 'var(--text-main)' }}>{formatMoney(so.totalAmount, so.currency)}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          Sub {formatMoney(so.subtotal, so.currency)} + Ship {formatMoney(so.shippingFee, so.currency)}
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: ob.bg, color: ob.text, border: `1px solid ${ob.border}` }}>
                            {so.orderStatus}
                          </span>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '1px 7px', borderRadius: '999px', backgroundColor: pb.bg, color: pb.text, border: `1px solid ${pb.border}` }}>
                            COD: {so.paymentStatus}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        {formatVnDateTime(so.createdAt)}
                      </td>
                      <td style={{ padding: '0.6rem', textAlign: 'right' }}>
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => openOrderModal(so)}>
                          Fulfill / Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedOrder && (
        <div className="poke-modal-overlay" onClick={() => !busy && setSelectedOrder(null)}>
          <div className="poke-modal" style={{ maxWidth: '760px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => !busy && setSelectedOrder(null)} aria-label="Close">&times;</button>
            <h2 style={{ margin: '0 0 0.25rem', color: 'var(--text-main)' }}>
              Seller Sub-Order #{selectedOrder.sellerOrderCode}
            </h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Parent Order: #{selectedOrder.parentOrderCode} • Status: <strong>{selectedOrder.orderStatus}</strong> • COD Payment: <strong>{selectedOrder.paymentStatus}</strong>
            </p>

            <div style={{ padding: '0.85rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', marginBottom: '1rem', fontSize: '0.84rem', lineHeight: 1.55 }}>
              <div><strong>Recipient:</strong> {selectedOrder.recipientName} • <strong>Phone:</strong> {selectedOrder.phoneNumber}</div>
              <div><strong>Address:</strong> {selectedOrder.shippingAddress}</div>
              {selectedOrder.customerNote && <div><strong>Customer Note:</strong> "{selectedOrder.customerNote}"</div>}
              {(selectedOrder.carrierName || selectedOrder.trackingNumber) && (
                <div><strong>Shipping Tracking:</strong> {selectedOrder.carrierName || 'Carrier'} — {selectedOrder.trackingNumber || '—'}</div>
              )}
              {selectedOrder.cancellationReason && (
                <div style={{ color: 'var(--weakness-text)', fontWeight: 600 }}>
                  Cancelled ({selectedOrder.cancelledBy}): {selectedOrder.cancellationReason}
                </div>
              )}
            </div>

            <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflowX: 'auto', marginBottom: '1rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '0.6rem 0.85rem' }}>Product (Your Store)</th>
                    <th style={{ padding: '0.6rem 0.85rem' }}>Variant</th>
                    <th style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>Price</th>
                    <th style={{ padding: '0.6rem 0.85rem', textAlign: 'center' }}>Qty</th>
                    <th style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map(it => (
                    <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem 0.85rem', fontWeight: 600 }}>{it.productName}</td>
                      <td style={{ padding: '0.6rem 0.85rem', color: 'var(--text-secondary)' }}>{it.variantSnapshot || it.selectedSize || '—'}</td>
                      <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>{formatMoney(it.unitPrice, selectedOrder.currency)}</td>
                      <td style={{ padding: '0.6rem 0.85rem', textAlign: 'center', fontWeight: 700 }}>{it.quantity}</td>
                      <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', fontWeight: 700 }}>{formatMoney(it.lineTotal, selectedOrder.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ padding: '0.65rem 0.85rem', backgroundColor: 'var(--well-bg)', display: 'flex', justifyContent: 'flex-end', gap: '1.25rem', fontSize: '0.84rem' }}>
                <span>Subtotal: <strong>{formatMoney(selectedOrder.subtotal, selectedOrder.currency)}</strong></span>
                <span>Shipping Fee: <strong>{formatMoney(selectedOrder.shippingFee, selectedOrder.currency)}</strong></span>
                <span style={{ color: 'var(--accent-primary)' }}>Sub-Order Total: <strong>{formatMoney(selectedOrder.totalAmount, selectedOrder.currency)}</strong></span>
              </div>
            </div>

            {selectedOrder.orderStatus !== 'Delivered' && selectedOrder.orderStatus !== 'Cancelled' && (
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {selectedOrder.orderStatus === 'Confirmed' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                    <input
                      className="poke-search-input"
                      style={{ paddingLeft: '0.75rem' }}
                      value={carrierName}
                      onChange={e => setCarrierName(e.target.value)}
                      placeholder="Carrier (e.g. GHN, GHTK, VNPost)..."
                    />
                    <input
                      className="poke-search-input"
                      style={{ paddingLeft: '0.75rem' }}
                      value={trackingNumber}
                      onChange={e => setTrackingNumber(e.target.value)}
                      placeholder="Tracking number..."
                    />
                    <input
                      className="poke-search-input"
                      style={{ paddingLeft: '0.75rem' }}
                      value={shippingNote}
                      onChange={e => setShippingNote(e.target.value)}
                      placeholder="Shipping note (optional)..."
                    />
                  </div>
                )}

                {(selectedOrder.orderStatus === 'Pending' || selectedOrder.orderStatus === 'Confirmed') && (
                  <input
                    className="poke-search-input"
                    style={{ paddingLeft: '0.75rem' }}
                    value={cancelReason}
                    onChange={e => setCancelReason(e.target.value)}
                    placeholder="Cancellation reason (min 5 chars if cancelling)..."
                  />
                )}

                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  {(selectedOrder.orderStatus === 'Pending' || selectedOrder.orderStatus === 'Confirmed') && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary poke-btn-sm"
                      style={{ color: 'var(--weakness-text)' }}
                      disabled={busy}
                      onClick={() => void handleTransition('Cancelled')}
                    >
                      Cancel &amp; Restore Stock
                    </button>
                  )}
                  {selectedOrder.orderStatus === 'Pending' && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      disabled={busy}
                      onClick={() => void handleTransition('Confirmed')}
                    >
                      Confirm Sub-Order
                    </button>
                  )}
                  {selectedOrder.orderStatus === 'Confirmed' && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      disabled={busy}
                      onClick={() => void handleTransition('Shipped')}
                    >
                      Mark Shipped
                    </button>
                  )}
                  {selectedOrder.orderStatus === 'Shipped' && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      disabled={busy}
                      onClick={() => void handleTransition('Delivered')}
                    >
                      Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
