import React, { useState, useEffect, useCallback } from 'react';
import type { VoucherItem, VoucherUpsertPayload } from '../../types/ecommerce';
import { ecommerceApi } from '../../services/ecommerceApi';

interface VoucherManagementPanelProps {
  mode: 'admin' | 'seller';
  onToast: (text: string, ok?: boolean) => void;
}

export const VoucherManagementPanel: React.FC<VoucherManagementPanelProps> = ({ mode, onToast }) => {
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scopeType, setScopeType] = useState<'All' | 'Official' | 'Marketplace'>(mode === 'admin' ? 'Official' : 'Marketplace');
  const [discountType, setDiscountType] = useState<'Percent' | 'FixedAmount'>('Percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscount, setMaxDiscount] = useState('25');
  const [minSubtotal, setMinSubtotal] = useState('20');
  const [usageLimit, setUsageLimit] = useState('100');
  const [busy, setBusy] = useState(false);

  const loadVouchers = useCallback(async () => {
    setLoading(true);
    try {
      const list = mode === 'admin' ? await ecommerceApi.adminGetVouchers() : await ecommerceApi.sellerGetVouchers();
      setVouchers(list);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load vouchers.', false);
    } finally {
      setLoading(false);
    }
  }, [mode, onToast]);

  useEffect(() => {
    void loadVouchers();
  }, [loadVouchers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload: VoucherUpsertPayload = {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim() || null,
        scopeType: mode === 'admin' ? scopeType : 'Marketplace',
        discountType,
        discountValue: Number(discountValue),
        maxDiscountAmount: discountType === 'Percent' && maxDiscount ? Number(maxDiscount) : null,
        minOrderSubtotal: Number(minSubtotal) || 0,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        isActive: true
      };
      if (mode === 'admin') {
        await ecommerceApi.adminCreateVoucher(payload);
      } else {
        await ecommerceApi.sellerCreateVoucher(payload);
      }
      setCode('');
      setTitle('');
      setDescription('');
      onToast(`Created voucher "${payload.code}".`, true);
      await loadVouchers();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create voucher.', false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (id: number) => {
    try {
      if (mode === 'admin') await ecommerceApi.adminToggleVoucher(id);
      else await ecommerceApi.sellerToggleVoucher(id);
      await loadVouchers();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to toggle voucher.', false);
    }
  };

  return (
    <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div>
        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
          🎟️ {mode === 'admin' ? 'Official Store & Platform Voucher Management' : 'My Shop Promotional Vouchers'}
        </h3>
        <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          {mode === 'admin'
            ? 'Create Official Store or sitewide promo codes validated securely at Checkout.'
            : 'Create store-specific promo codes applicable exclusively to orders from your shop.'}
        </p>
      </div>

      <form onSubmit={handleCreate} style={{ padding: '1rem', borderRadius: '10px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.6rem' }}>
          <input className="poke-input" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} required minLength={3} maxLength={40} placeholder="CODE (e.g. SPRING15)" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))} />
          <input className="poke-input" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} required minLength={3} maxLength={120} placeholder="Promo Title" value={title} onChange={e => setTitle(e.target.value)} />
          {mode === 'admin' && (
            <select className="poke-select" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} value={scopeType} onChange={e => setScopeType(e.target.value as 'Official' | 'All')}>
              <option value="Official">Official Store Only</option>
              <option value="All">All Catalog (Platform)</option>
            </select>
          )}
          <select className="poke-select" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} value={discountType} onChange={e => setDiscountType(e.target.value as 'Percent' | 'FixedAmount')}>
            <option value="Percent">Percent (%)</option>
            <option value="FixedAmount">Fixed Amount ($)</option>
          </select>
          <input type="number" step="0.01" min={0.01} className="poke-input" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} required placeholder={discountType === 'Percent' ? 'Discount %' : 'Discount $'} value={discountValue} onChange={e => setDiscountValue(e.target.value)} />
          {discountType === 'Percent' && (
            <input type="number" step="0.01" min={0.01} className="poke-input" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} placeholder="Max Cap $" value={maxDiscount} onChange={e => setMaxDiscount(e.target.value)} />
          )}
          <input type="number" step="0.01" min={0} className="poke-input" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} placeholder="Min Subtotal $" value={minSubtotal} onChange={e => setMinSubtotal(e.target.value)} />
          <input type="number" min={1} className="poke-input" style={{ padding: '0.45rem 0.65rem', borderRadius: '6px' }} placeholder="Usage Limit" value={usageLimit} onChange={e => setUsageLimit(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="poke-input" style={{ flex: 1, minWidth: '200px', padding: '0.45rem 0.65rem', borderRadius: '6px' }} maxLength={300} placeholder="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} />
          <button type="submit" className="poke-btn poke-btn-primary poke-btn-sm" disabled={busy}>
            {busy ? 'Creating...' : '+ Create Voucher'}
          </button>
        </div>
      </form>

      {loading ? (
        <div style={{ color: 'var(--text-secondary)' }}>Loading vouchers...</div>
      ) : vouchers.length === 0 ? (
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.84rem' }}>No vouchers created yet.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.75rem' }}>
          {vouchers.map(v => (
            <div key={v.id} style={{ padding: '0.85rem', borderRadius: '10px', border: '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.95rem', color: 'var(--accent-primary)', fontFamily: 'monospace' }}>{v.code}</strong>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', backgroundColor: v.isActive ? 'var(--strength-bg)' : 'var(--weakness-bg)', color: v.isActive ? 'var(--strength-text)' : 'var(--weakness-text)' }}>
                  {v.isActive ? 'Active' : 'Paused'}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-main)' }}>{v.title}</div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                {v.discountType === 'Percent' ? `${v.discountValue}% off` : `$${v.discountValue.toFixed(2)} off`}
                {v.maxDiscountAmount ? ` (max $${v.maxDiscountAmount.toFixed(2)})` : ''} • Min ${v.minOrderSubtotal.toFixed(2)}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Scope: {v.scopeType}{v.sellerName ? ` (${v.sellerName})` : ''} • Used: {v.usedCount}{v.usageLimit ? `/${v.usageLimit}` : ''}
              </div>
              <div style={{ marginTop: '0.3rem' }}>
                <button type="button" className="pb-mini-btn" onClick={() => void handleToggle(v.id)}>
                  {v.isActive ? 'Pause Voucher' : 'Activate Voucher'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
