import React, { useState, useEffect } from 'react';
import type { Product } from '../../types/product';
import type { SellerReview } from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';
import { useI18n } from '../../i18n/I18nContext';

interface ProductDetailModalProps {
  product: Product | null;
  allProducts?: Product[];
  onSelectRelated?: (product: Product) => void;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number, selectedSize?: string) => Promise<boolean> | boolean | void;
  onOpenSeller?: (slug: string) => void;
  onOpenCustomCardCreator?: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts = [],
  onSelectRelated,
  onClose,
  onAddToCart,
  onOpenSeller,
  onOpenCustomCardCreator
}) => {
  const { t } = useI18n();
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState<string | undefined>(() => {
    return product?.specs?.sizes && product.specs.sizes.length > 0 ? product.specs.sizes[0] : undefined;
  });
  const [addedNotice, setAddedNotice] = useState(false);
  const [activeImage, setActiveImage] = useState<string>('');
  const [zoomed, setZoomed] = useState(false);

  // Phase 5: Product reviews & report modal state
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('MisleadingDescription');
  const [reportDetails, setReportDetails] = useState('');
  const [reportEvidence, setReportEvidence] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    // Reset quantity & variant selection when switching between products
    setQty(1);
    setSelectedSize(product.specs?.sizes && product.specs.sizes.length > 0 ? product.specs.sizes[0] : undefined);
    setAddedNotice(false);
    setActiveImage(product.gallery && product.gallery.length > 0 ? product.gallery[0] : product.image);
    setZoomed(false);
    setReportOpen(false);
    setReportMsg(null);
    marketplaceApi.getProductReviews(product.id)
      .then(res => {
        if (!cancelled) {
          setReviews(res.reviews || []);
          setReviewsCount(res.totalCount || 0);
        }
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      });
    return () => { cancelled = true; };
  }, [product]);

  if (!product) return null;

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportDetails.trim().length < 10) {
      setReportMsg({ text: 'Please describe the issue in at least 10 characters.', ok: false });
      return;
    }
    setReportBusy(true);
    setReportMsg(null);
    try {
      const rpt = await marketplaceApi.reportProduct(product.id, {
        reasonCategory: reportReason,
        details: reportDetails.trim(),
        evidenceUrl: reportEvidence.trim() || undefined
      });
      setReportMsg({ text: `Report #${rpt.reportCode} submitted (${rpt.severity}). Our moderation team will review it.`, ok: true });
      setReportDetails('');
      setReportEvidence('');
      setReportOpen(false);
    } catch (err) {
      setReportMsg({ text: err instanceof Error ? err.message : 'Unable to submit report.', ok: false });
    } finally {
      setReportBusy(false);
    }
  };

  const handleAdd = async () => {
    const ok = await onAddToCart(product, qty, selectedSize);
    if (ok !== false) {
      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 2200);
    }
  };

  const discountPercent = product.originalPrice 
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : null;

  return (
    <div className="poke-modal-overlay" onClick={onClose}>
      <div 
        className="poke-modal" 
        onClick={e => e.stopPropagation()} 
        style={{ maxWidth: '820px', padding: '1.75rem' }}
      >
        <button className="poke-modal-close" onClick={onClose} aria-label="Close modal">&times;</button>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', alignItems: 'start' }}>
          {/* Left: Product Image Gallery + Click-to-Zoom */}
          <div>
            {(() => {
              const gallery = product.gallery && product.gallery.length > 0 ? product.gallery : [product.image];
              const displayImg = activeImage || gallery[0] || product.image;
              return (
                <>
                  <div
                    onClick={() => setZoomed(z => !z)}
                    title={zoomed ? 'Click to reset zoom' : 'Click to zoom product image'}
                    style={{
                      position: 'relative',
                      borderRadius: 'var(--radius-md)',
                      overflow: 'hidden',
                      backgroundColor: 'var(--well-bg)',
                      border: '1px solid var(--border-color)',
                      aspectRatio: '1 / 1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: zoomed ? 'zoom-out' : 'zoom-in'
                    }}
                  >
                    <img
                      src={displayImg}
                      alt={product.title}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        transform: zoomed ? 'scale(1.65)' : 'scale(1)',
                        transition: 'transform 0.25s ease'
                      }}
                    />

                    <span style={{
                      position: 'absolute',
                      bottom: '10px',
                      right: '10px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(15, 23, 42, 0.7)',
                      color: '#FFFFFF'
                    }}>
                      {zoomed ? '🔍 Zoomed (Click to exit)' : '🔍 Click to Zoom'}
                    </span>

                    {product.badge && (
                      <span style={{
                        position: 'absolute',
                        top: '12px',
                        left: '12px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--accent-primary)',
                        color: '#FFFFFF'
                      }}>
                        {product.badge}
                      </span>
                    )}
                  </div>

                  {gallery.length > 1 && (
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
                      {gallery.map((gUrl, gIdx) => {
                        const isSelected = displayImg === gUrl;
                        return (
                          <button
                            key={`${gUrl}-${gIdx}`}
                            type="button"
                            onClick={() => { setActiveImage(gUrl); setZoomed(false); }}
                            style={{
                              width: '56px',
                              height: '56px',
                              padding: 0,
                              borderRadius: '8px',
                              overflow: 'hidden',
                              border: isSelected ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              cursor: 'pointer',
                              backgroundColor: 'var(--well-bg)'
                            }}
                          >
                            <img src={gUrl} alt={`${product.title} view ${gIdx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}

            {/* Quick badges under image */}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, textAlign: 'center', padding: '0.5rem', backgroundColor: 'var(--well-bg)', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.75rem' }}>
                <span style={{ display: 'block', color: 'var(--text-muted)' }}>Status</span>
                <strong style={{ color: product.inStock ? '#10B981' : 'var(--weakness-text)' }}>
                  {product.inStock ? 'In Stock' : 'Sold Out'}
                </strong>
              </div>
              <div style={{ flex: 1, textAlign: 'center', padding: '0.5rem', backgroundColor: 'var(--well-bg)', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.75rem' }}>
                <span style={{ display: 'block', color: 'var(--text-muted)' }}>Category</span>
                <strong style={{ color: 'var(--text-main)' }}>{product.category}</strong>
              </div>
              <div style={{ flex: 1, textAlign: 'center', padding: '0.5rem', backgroundColor: 'var(--well-bg)', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.75rem' }}>
                <span style={{ display: 'block', color: 'var(--text-muted)' }}>Type</span>
                <strong style={{ color: 'var(--accent-primary)' }}>{product.productType}</strong>
              </div>
            </div>
          </div>

          {/* Right: Product Info & Actions */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {/* Header info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {product.category}
              </span>
              {product.featuredPokemon && (
                <span style={{
                  fontSize: '0.75rem',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--accent-light)',
                  color: 'var(--accent-primary)',
                  fontWeight: 700
                }}>
                  Inspired by {product.featuredPokemon} {product.pokemonDexNumber}
                </span>
              )}
            </div>

            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 0.5rem', lineHeight: 1.3 }}>
              {product.title}
            </h2>

            {/* Ratings & Source Seller Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', fontSize: '0.85rem', flexWrap: 'wrap' }}>
              <span style={{ color: '#F59E0B', fontWeight: 800 }}>★ {product.rating.toFixed(1)}</span>
              <span style={{ color: 'var(--text-secondary)' }}>• {product.reviewCount} verified customer reviews</span>
              {product.productSource === 'Marketplace' && product.seller ? (
                <button
                  type="button"
                  onClick={() => {
                    const slug = product.seller!.slug;
                    onClose();
                    onOpenSeller?.(slug);
                  }}
                  style={{
                    border: '1px solid var(--info-border)',
                    backgroundColor: 'var(--info-bg)',
                    color: 'var(--text-main)',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    padding: '2px 10px',
                    borderRadius: '999px',
                    cursor: 'pointer'
                  }}
                >
                  Sold by: 🏪 {product.seller.shopName}
                </button>
              ) : (
                <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '2px 10px', borderRadius: '999px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
                  Official PokémonLife Store
                </span>
              )}
            </div>

            {/* Price Box */}
            <div style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '10px',
              padding: '0.75rem 1rem',
              backgroundColor: 'var(--well-bg)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              marginBottom: '1.25rem'
            }}>
              <span style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--accent-primary)' }}>
                ${product.price.toFixed(2)}
              </span>
              {product.originalPrice && (
                <>
                  <span style={{ fontSize: '1rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                    ${product.originalPrice.toFixed(2)}
                  </span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--weakness-border)', backgroundColor: 'var(--weakness-bg)', padding: '2px 6px', borderRadius: '4px' }}>
                    Save {discountPercent}%
                  </span>
                </>
              )}
            </div>

            {/* Description */}
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 1.25rem' }}>
              {product.description}
            </p>

            {/* Specifications */}
            {product.specs && (
              <div style={{ marginBottom: '1.25rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase', display: 'block', marginBottom: '0.5rem' }}>
                  Specifications
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem', fontSize: '0.82rem' }}>
                  {product.specs.material && (
                    <div><span style={{ color: 'var(--text-muted)' }}>Material:</span> <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>{product.specs.material}</span></div>
                  )}
                  {product.specs.dimensions && (
                    <div><span style={{ color: 'var(--text-muted)' }}>Fit/Dimensions:</span> <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>{product.specs.dimensions}</span></div>
                  )}
                  {product.specs.weight && (
                    <div><span style={{ color: 'var(--text-muted)' }}>Weight:</span> <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>{product.specs.weight}</span></div>
                  )}
                  {product.specs.origin && (
                    <div><span style={{ color: 'var(--text-muted)' }}>Origin:</span> <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>{product.specs.origin}</span></div>
                  )}
                </div>
              </div>
            )}

            {/* Size / Variant Picker (if available) */}
            {product.specs?.sizes && product.specs.sizes.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', display: 'block', marginBottom: '0.4rem' }}>
                  Select Size / Model: <strong style={{ color: 'var(--accent-primary)' }}>{selectedSize}</strong>
                </span>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {product.specs.sizes.map(s => (
                    <button
                      key={s}
                      type="button"
                      className={`poke-filter-pill ${selectedSize === s ? 'active' : ''}`}
                      onClick={() => setSelectedSize(s)}
                      style={{ minWidth: '40px', textAlign: 'center' }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

              {/* Quantity and Add to Cart Button */}
              {product.isCustom && onOpenCustomCardCreator ? (
                <button
                  type="button"
                  className="poke-btn poke-btn-primary"
                  onClick={() => {
                    onClose();
                    onOpenCustomCardCreator();
                  }}
                  style={{ width: '100%', padding: '0.8rem 1.25rem', fontSize: '0.95rem', marginTop: 'auto' }}
                >
                  ✨ Open Custom Card Creator & Choose Design
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginTop: 'auto' }}>
                  <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--well-bg)' }}>
                    <button
                      type="button"
                      className="poke-btn poke-btn-secondary"
                      onClick={() => setQty(Math.max(1, qty - 1))}
                      style={{ border: 'none', background: 'none', padding: '0.5rem 0.75rem' }}
                    >
                      -
                    </button>
                    <span style={{ minWidth: '32px', textAlign: 'center', fontWeight: 700, fontSize: '0.9rem' }}>{qty}</span>
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary"
                  onClick={() => setQty(Math.min(product.stockCount ?? product.stockQuantity ?? 99, qty + 1))}
                  disabled={qty >= (product.stockCount ?? product.stockQuantity ?? 99)}
                  style={{ border: 'none', background: 'none', padding: '0.5rem 0.75rem' }}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="poke-btn poke-btn-primary"
                onClick={handleAdd}
                disabled={!product.inStock}
                style={{ flex: 1, padding: '0.75rem 1.25rem', fontSize: '0.95rem' }}
              >
                {addedNotice ? t('store.added') : `${t('store.addToCart')} • $${(product.price * qty).toFixed(2)}`}
              </button>
            </div>
              )}

            {/* Buyer Assurance Strip (Amazon / Shopee style) */}
            <div style={{
              marginTop: '0.85rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '0.45rem',
              fontSize: '0.71rem',
              color: 'var(--text-secondary)',
              backgroundColor: 'var(--well-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.55rem 0.65rem',
              textAlign: 'center'
            }}>
              <div>🚚 Free ship ≥ $50</div>
              <div>🛡️ Buyer Protection</div>
              <div>💵 COD Supported</div>
            </div>

            <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary poke-btn-sm"
                style={{ fontSize: '0.76rem', color: 'var(--weakness-text)' }}
                onClick={() => { setReportOpen(v => !v); setReportMsg(null); }}
              >
                🚩 {reportOpen ? 'Cancel Report' : 'Report Product Violation'}
              </button>
            </div>
          </div>
        </div>

        {reportMsg && (
          <div style={{
            marginTop: '1rem',
            padding: '0.7rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: reportMsg.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
            color: reportMsg.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
            border: `1px solid ${reportMsg.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
            fontSize: '0.84rem',
            fontWeight: 600
          }}>
            {reportMsg.text}
          </div>
        )}

        {reportOpen && (
          <form onSubmit={handleReportSubmit} style={{ marginTop: '1rem', padding: '1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>Report Product Safety / Policy Issue</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem' }}>
              <select className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={reportReason} onChange={e => setReportReason(e.target.value)}>
                <option value="Counterfeit">Counterfeit / Fake Goods</option>
                <option value="IPViolation">Intellectual Property Violation</option>
                <option value="Fraud">Fraud / Scam Listing</option>
                <option value="SafetyHazard">Safety Hazard</option>
                <option value="MisleadingDescription">Misleading Description / Photos</option>
                <option value="InappropriateContent">Inappropriate Content</option>
                <option value="Other">Other</option>
              </select>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={reportEvidence} onChange={e => setReportEvidence(e.target.value)} placeholder="Evidence URL (optional)..." />
            </div>
            <textarea className="poke-search-input" style={{ padding: '0.65rem 0.75rem', minHeight: '70px' }} required minLength={10} value={reportDetails} onChange={e => setReportDetails(e.target.value)} placeholder="Provide clear details (min 10 characters)..." />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="poke-btn poke-btn-primary poke-btn-sm" disabled={reportBusy}>
                {reportBusy ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}

        {/* Verified Customer Reviews */}
        <div style={{ marginTop: '1.35rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-main)' }}>
            ⭐ Verified Customer Reviews ({reviewsCount})
          </h3>
          {reviews.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No verified purchase reviews yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '220px', overflowY: 'auto' }}>
              {reviews.map(rv => (
                <div key={rv.id} style={{ padding: '0.7rem 0.85rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)', fontSize: '0.82rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <strong>{rv.reviewerUsername} • {'★'.repeat(rv.rating)}{'☆'.repeat(5 - rv.rating)}</strong>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{formatVnDateTime(rv.createdAt)}</span>
                  </div>
                  {rv.title && <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{rv.title}</div>}
                  <div style={{ color: 'var(--text-main)' }}>{rv.comment}</div>
                  {rv.sellerReply && (
                    <div style={{ marginTop: '0.45rem', padding: '0.45rem 0.65rem', borderRadius: '6px', backgroundColor: 'var(--card-bg)', borderLeft: '3px solid var(--accent-primary)', fontSize: '0.78rem' }}>
                      <strong>Seller Reply:</strong> {rv.sellerReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cross-sell / Related Products (TCGplayer / Amazon style) */}
        {(() => {
          const protectCrossSell = product.isTradingCard
            ? ['Card Sleeves', 'Top Loaders', 'Magnetic Card Holders', 'Deck Boxes']
            : [];
          const related = allProducts
            .filter(p => p.id !== product.id && p.inStock)
            .sort((a, b) => {
              const score = (x: Product) =>
                (x.category === product.category ? 3 : 0) +
                (protectCrossSell.includes(x.category) ? 2 : 0) +
                (x.brand && x.brand === product.brand ? 1 : 0);
              return score(b) - score(a);
            })
            .slice(0, 4);

          if (related.length === 0 || !onSelectRelated) return null;
          return (
            <div style={{ marginTop: '1.35rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
              <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {product.isTradingCard ? '🛡️ Complete Your Collection / Protection Pairings' : '✨ You Might Also Like'}
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.6rem' }}>
                {related.map(rp => (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => onSelectRelated(rp)}
                    style={{
                      textAlign: 'left',
                      padding: '0.55rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--well-bg)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem',
                      color: 'inherit'
                    }}
                  >
                    <img
                      src={rp.image}
                      alt={rp.title}
                      style={{ width: '100%', height: '84px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-main)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {rp.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--accent-primary)' }}>
                      ${rp.price.toFixed(2)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
