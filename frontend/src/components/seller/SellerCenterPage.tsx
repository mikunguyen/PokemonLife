import React, { useState, useEffect, useCallback } from 'react';
import type { User } from '../../types/auth';
import type { SellerProfile, SellerCategory, PublicSellerStorefront, SellerProductsListResponse, SellerOrdersListResponse, SellerBalances } from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatMoney, formatVnDateTime } from '../../services/adminOrdersApi';
import { SellerProductsPanel } from './SellerProductsPanel';
import { SellerOrdersPanel } from './SellerOrdersPanel';
import { SellerFinancePanel } from './SellerFinancePanel';
import { SellerQualityPanel } from './SellerQualityPanel';
import { VoucherManagementPanel } from '../admin/VoucherManagementPanel';

interface SellerCenterPageProps {
  currentUser: User | null;
  onNavigateBecomeSeller: () => void;
  onNavigateToStore: () => void;
}

export const SellerCenterPage: React.FC<SellerCenterPageProps> = ({
  currentUser,
  onNavigateBecomeSeller,
  onNavigateToStore
}) => {
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [categories, setCategories] = useState<SellerCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [activeSection, setActiveSection] = useState<'overview' | 'products' | 'add-product' | 'inventory' | 'orders' | 'reviews' | 'performance' | 'earnings' | 'payouts' | 'vouchers' | 'settings'>('overview');
  const [productSummary, setProductSummary] = useState<SellerProductsListResponse['summary'] | null>(null);
  const [orderSummary, setOrderSummary] = useState<SellerOrdersListResponse['summary'] | null>(null);
  const [balances, setBalances] = useState<SellerBalances | null>(null);

  // Store Settings Form
  const [shopName, setShopName] = useState('');
  const [description, setDescription] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [primaryCategory, setPrimaryCategory] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  // Storefront preview modal
  const [previewStore, setPreviewStore] = useState<PublicSellerStorefront | null>(null);

  const loadSeller = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setStatusCode(null);
    try {
      const [profile, cats] = await Promise.all([
        marketplaceApi.getMySellerProfile(),
        marketplaceApi.getCategories()
      ]);
      setSeller(profile);
      setCategories(cats);
      setShopName(profile.shopName);
      setDescription(profile.description);
      setPickupAddress(profile.pickupAddress);
      setPrimaryCategory(profile.primaryCategory);
      setAvatarUrl(profile.avatarUrl || '');
      setBannerUrl(profile.bannerUrl || '');

      if (profile.status === 'Approved') {
        const [prodRes, ordRes, dashRes] = await Promise.all([
          marketplaceApi.sellerGetProducts({ pageSize: 1 }),
          marketplaceApi.sellerGetOrders({ pageSize: 1 }),
          marketplaceApi.sellerGetDashboard()
        ]);
        setProductSummary(prodRes.summary);
        setOrderSummary(ordRes.summary);
        setBalances(dashRes.balances);
      } else {
        setActiveSection('performance');
      }
    } catch (err: unknown) {
      const st = (err as { status?: number })?.status ?? null;
      if (st === 403) {
        try {
          const myApps = await marketplaceApi.getMyApplications();
          if (myApps.seller && myApps.seller.status === 'Suspended') {
            setSeller(myApps.seller);
            setActiveSection('performance');
            setLoading(false);
            return;
          }
        } catch {
          // Ignore secondary fetch error
        }
      }
      setStatusCode(st);
      setError(err instanceof Error ? err.message : 'Unable to load Seller Center.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadSeller();
  }, [loadSeller]);

  if (!currentUser || statusCode === 403 || (!loading && !seller)) {
    return (
      <div className="poke-card" style={{ maxWidth: '560px', margin: '3rem auto', padding: '2.5rem', textAlign: 'center', borderRadius: 'var(--radius-lg)' }}>
        <h2 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>Seller Center Access Restricted</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          {error || 'Seller Center is exclusively available to approved third-party Sellers in good standing.'}
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="poke-btn poke-btn-secondary" onClick={onNavigateToStore}>Back to Store</button>
          <button type="button" className="poke-btn poke-btn-primary" onClick={onNavigateBecomeSeller}>Seller Onboarding Status</button>
        </div>
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await marketplaceApi.updateMySellerProfile({
        shopName: shopName.trim(),
        description: description.trim(),
        pickupAddress: pickupAddress.trim(),
        primaryCategory,
        avatarUrl: avatarUrl.trim(),
        bannerUrl: bannerUrl.trim()
      });
      setSeller(updated);
      setToast({ text: 'Storefront settings updated successfully.', ok: true });
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : 'Update failed.', ok: false });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewStorefront = async () => {
    if (!seller) return;
    try {
      const pub = await marketplaceApi.getPublicStorefront(seller.slug);
      setPreviewStore(pub);
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : 'Cannot preview storefront.', ok: false });
    }
  };

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {toast && (
        <div style={{
          padding: '0.85rem 1.15rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: toast.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
          color: toast.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
          border: `1px solid ${toast.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
          fontWeight: 600
        }}>
          {toast.text}
        </div>
      )}

      {loading && <div className="poke-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Seller Center...</div>}

      {!loading && seller && (
        <>
          <div className="poke-card" style={{ padding: '1.5rem', borderRadius: 'var(--radius-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <span style={{ padding: '2px 10px', borderRadius: '999px', backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)', fontSize: '0.74rem', fontWeight: 800 }}>
                  {seller.status} Seller
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>/{seller.slug}</span>
              </div>
              <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)' }}>{seller.shopName} — Seller Center</h1>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Approved {formatVnDateTime(seller.approvedAt)} • Primary Category: {seller.primaryCategory}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => void handlePreviewStorefront()}>
                Preview Public Storefront
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'overview' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('overview')}>
                Overview
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'products' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('products')}>
                Products ({productSummary?.total ?? 0})
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'add-product' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('add-product')}>
                Add Product
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'inventory' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('inventory')}>
                Inventory
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'orders' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('orders')}>
                Orders ({orderSummary?.total ?? 0})
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'reviews' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('reviews')}>
                Reviews
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'performance' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('performance')}>
                Performance &amp; Appeals
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'earnings' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('earnings')}>
                Earnings
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'payouts' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('payouts')}>
                Payouts
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'vouchers' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('vouchers')}>
                🎟️ Vouchers
              </button>
              <button type="button" className={`poke-btn poke-btn-sm ${activeSection === 'settings' ? 'poke-btn-primary' : 'poke-btn-secondary'}`} onClick={() => setActiveSection('settings')}>
                Store Settings
              </button>
            </div>
          </div>

          {activeSection === 'overview' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
              <div className="poke-card" style={{ padding: '1.15rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>STORE STATUS</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--strength-text)', marginTop: '0.25rem' }}>{seller.status}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  {seller.verificationBadge ? 'Identity & Contact Verified' : 'Standard Merchant'}
                </div>
              </div>
              <div className="poke-card" style={{ padding: '1.15rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>APPROVED PRODUCTS</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.25rem' }}>{productSummary?.approved ?? 0}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  Pending: {productSummary?.pending ?? 0} • Rejected: {productSummary?.rejected ?? 0}
                </div>
              </div>
              <div className="poke-card" style={{ padding: '1.15rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>VIOLATIONS RECORDED</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.25rem' }}>{seller.violationCount}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Account standing clean</div>
              </div>
              <div className="poke-card" style={{ padding: '1.15rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>SELLER ORDERS</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '0.25rem' }}>{orderSummary?.total ?? 0}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  Pending: {orderSummary?.pending ?? 0} • Delivered: {orderSummary?.delivered ?? 0}
                </div>
              </div>
              <div className="poke-card" style={{ padding: '1.15rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 700 }}>AVAILABLE BALANCE</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--strength-text)', marginTop: '0.25rem' }}>
                  {formatMoney(balances?.availableBalance ?? 0, balances?.currency ?? 'USD')}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  Pending reconciliation: {formatMoney(balances?.pendingBalance ?? 0, balances?.currency ?? 'USD')}
                </div>
              </div>
            </div>
          )}

          {(activeSection === 'products' || activeSection === 'add-product' || activeSection === 'inventory') && (
            <SellerProductsPanel
              mode={activeSection}
              categories={categories}
              onSwitchMode={next => setActiveSection(next)}
              onSummaryChange={setProductSummary}
            />
          )}

          {activeSection === 'orders' && (
            <SellerOrdersPanel onSummaryChange={setOrderSummary} />
          )}

          {(activeSection === 'earnings' || activeSection === 'payouts') && (
            <SellerFinancePanel mode={activeSection} onBalancesChange={setBalances} />
          )}

          {(activeSection === 'reviews' || activeSection === 'performance') && (
            <SellerQualityPanel mode={activeSection} />
          )}

          {activeSection === 'vouchers' && (
            <VoucherManagementPanel mode="seller" onToast={(text, ok = true) => { setToast({ text, ok }); setTimeout(() => setToast(null), 3500); }} />
          )}

          {activeSection === 'settings' && (
            <form className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }} onSubmit={handleSaveSettings}>
              <h2 style={{ margin: '0 0 1rem', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>Store Settings</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.9rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Shop Name</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={3} value={shopName} onChange={e => setShopName(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Primary Category</label>
                  <select className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={primaryCategory} onChange={e => setPrimaryCategory(e.target.value)}>
                    {categories.map(c => <option key={c.slug} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Pickup Address</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} required minLength={10} value={pickupAddress} onChange={e => setPickupAddress(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Avatar URL</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)} placeholder="https://..." />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Banner URL</label>
                  <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={bannerUrl} onChange={e => setBannerUrl(e.target.value)} placeholder="https://..." />
                </div>
              </div>
              <div style={{ marginTop: '0.9rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Shop Description</label>
                <textarea className="poke-search-input" style={{ padding: '0.75rem', minHeight: '90px' }} required minLength={20} value={description} onChange={e => setDescription(e.target.value)} />
              </div>
              <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="poke-btn poke-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Storefront Settings'}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {previewStore && (
        <div className="poke-modal-overlay" onClick={() => setPreviewStore(null)}>
          <div className="poke-modal" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => setPreviewStore(null)} aria-label="Close">&times;</button>
            <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: '999px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', fontSize: '0.72rem', fontWeight: 800, marginBottom: '0.5rem' }}>
              Public Marketplace Storefront (/api/marketplace/sellers/{previewStore.slug})
            </span>
            <h2 style={{ margin: '0 0 0.35rem', color: 'var(--text-main)' }}>{previewStore.shopName}</h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              {previewStore.businessType} • {previewStore.primaryCategory} • {previewStore.verificationBadge ? 'Verified Seller' : 'Standard Seller'}
            </div>
            <p style={{ color: 'var(--text-main)', lineHeight: 1.55 }}>{previewStore.description}</p>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.6rem' }}>
              Approved at: {formatVnDateTime(previewStore.approvedAt)} • Active products: {previewStore.activeProductCount}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
