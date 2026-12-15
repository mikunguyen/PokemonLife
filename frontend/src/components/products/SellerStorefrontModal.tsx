import React, { useState, useEffect, useCallback } from 'react';
import type { PublicSellerStorefront } from '../../types/marketplace';
import type { Product } from '../../types/product';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';

interface SellerStorefrontModalProps {
  sellerSlug: string | null;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, qty?: number) => Promise<boolean> | boolean | void;
}

export const SellerStorefrontModal: React.FC<SellerStorefrontModalProps> = ({
  sellerSlug,
  onClose,
  onSelectProduct,
  onAddToCart
}) => {
  const [storefront, setStorefront] = useState<PublicSellerStorefront | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStorefront = useCallback(async () => {
    if (!sellerSlug) return;
    setLoading(true);
    setError(null);
    try {
      const [store, prodRes] = await Promise.all([
        marketplaceApi.getPublicStorefront(sellerSlug),
        marketplaceApi.getPublicStorefrontProducts(sellerSlug, { search, pageSize: 24 })
      ]);
      setStorefront(store);
      setProducts(prodRes.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Seller storefront.');
    } finally {
      setLoading(false);
    }
  }, [sellerSlug, search]);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  if (!sellerSlug) return null;

  return (
    <div className="poke-modal-overlay" onClick={onClose}>
      <div className="poke-modal" style={{ maxWidth: '900px', padding: '1.5rem' }} onClick={e => e.stopPropagation()}>
        <button className="poke-modal-close" onClick={onClose} aria-label="Close">&times;</button>

        {loading && <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Seller storefront...</div>}
        {error && <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--weakness-text)' }}>{error}</div>}

        {!loading && !error && storefront && (
          <div>
            <div style={{
              padding: '1.25rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--well-bg)',
              border: '1px solid var(--border-color)',
              marginBottom: '1.15rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                    <span style={{ padding: '2px 8px', borderRadius: '999px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', fontSize: '0.72rem', fontWeight: 800 }}>
                      Marketplace Storefront
                    </span>
                    {storefront.verificationBadge && (
                      <span style={{ padding: '2px 8px', borderRadius: '999px', backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)', fontSize: '0.72rem', fontWeight: 700 }}>
                        Verified Seller
                      </span>
                    )}
                  </div>
                  <h2 style={{ margin: 0, color: 'var(--text-main)' }}>{storefront.shopName}</h2>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    {storefront.businessType} • {storefront.primaryCategory} • Active Products: <strong>{storefront.activeProductCount}</strong> • Approved {formatVnDateTime(storefront.approvedAt)}
                  </div>
                </div>
              </div>
              <p style={{ margin: '0.75rem 0 0', fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: 1.5 }}>{storefront.description}</p>
            </div>

            <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <input
                className="poke-search-input"
                style={{ paddingLeft: '0.75rem', maxWidth: '320px' }}
                placeholder="Search this seller's products..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Showing {products.length} items
              </span>
            </div>

            {products.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                No approved products listed in this storefront yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '0.9rem' }}>
                {products.map(p => (
                  <div
                    key={p.id}
                    className="poke-card"
                    style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                    onClick={() => {
                      onSelectProduct(p);
                      onClose();
                    }}
                  >
                    <img src={p.image} alt={p.title} style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '6px' }} />
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{p.category}</div>
                    <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.9rem' }}>{p.title}</div>
                    <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: 'var(--accent-primary)' }}>${p.price.toFixed(2)}</strong>
                      <button
                        type="button"
                        className="poke-btn poke-btn-primary poke-btn-sm"
                        disabled={!p.inStock}
                        onClick={e => {
                          e.stopPropagation();
                          void onAddToCart(p, 1);
                        }}
                      >
                        {p.inStock ? 'Add' : 'Out'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
