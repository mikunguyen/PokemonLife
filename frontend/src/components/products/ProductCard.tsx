import React from 'react';
import type { Product } from '../../types/product';
import { useI18n } from '../../i18n/I18nContext';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product, e: React.MouseEvent) => void;
  onOpenSeller?: (slug: string) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: number, e: React.MouseEvent) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelect,
  onAddToCart,
  onOpenSeller,
  isWishlisted = false,
  onToggleWishlist
}) => {
  const { t } = useI18n();
  const discountPercent = product.originalPrice 
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : null;
  const stockQty = product.stockCount ?? product.stockQuantity ?? (product.inStock ? 99 : 0);
  const isLowStock = product.inStock && stockQty > 0 && stockQty <= 10;
  const hasMultipleSizes = Boolean(product.specs?.sizes && product.specs.sizes.length > 1);

  return (
    <div 
      className="poke-product-card" 
      onClick={() => onSelect(product)}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onSelect(product); }}
      style={{ cursor: 'pointer' }}
    >
      <div className="poke-product-img-wrap">
        <img 
          src={product.image} 
          alt={product.title} 
          className="poke-product-img" 
          loading="lazy"
        />

        {/* Badges */}
        <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 2 }}>
          {product.badge && (
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              padding: '3px 8px',
              borderRadius: '6px',
              backgroundColor: product.badge === 'Best Seller' ? 'var(--accent-primary)' :
                               product.badge === 'Limited' ? '#8B5CF6' :
                               product.badge === 'New' ? '#10B981' : '#F59E0B',
              color: '#FFFFFF',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
            }}>
              {product.badge}
            </span>
          )}

          {discountPercent && (
            <span style={{
              fontSize: '0.68rem',
              fontWeight: 800,
              padding: '2px 6px',
              borderRadius: '4px',
              backgroundColor: 'rgba(239, 83, 80, 0.95)',
              color: '#FFFFFF'
            }}>
              -{discountPercent}%
            </span>
          )}
        </div>

        {/* Featured Pokémon Pill */}
        {product.featuredPokemon && (
          <div style={{
            position: 'absolute',
            bottom: '10px',
            right: '10px',
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            color: '#FFFFFF',
            fontSize: '0.72rem',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '12px',
            zIndex: 2
          }}>
            {product.featuredPokemon}
          </div>
        )}

        {/* Wishlist Heart Toggle */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={e => onToggleWishlist(product.id, e)}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            title={isWishlisted ? 'Remove from Saved' : 'Save to Wishlist'}
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.65)',
              backgroundColor: isWishlisted ? 'rgba(239, 83, 80, 0.95)' : 'rgba(15, 23, 42, 0.45)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 3,
              fontSize: '0.95rem',
              transition: 'transform 0.12s ease'
            }}
          >
            {isWishlisted ? '♥' : '♡'}
          </button>
        )}
      </div>

      <div className="poke-product-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
          <span className="poke-product-category">{product.category} • {product.productType}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.78rem', color: '#F59E0B', fontWeight: 700 }}>
            <span>★</span>
            <span>{product.rating.toFixed(1)}</span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>({product.reviewCount})</span>
          </div>
        </div>

        <h3 className="poke-product-title">{product.title}</h3>

        {/* Official vs Marketplace Seller Source Pill */}
        <div style={{ marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          {product.productSource === 'Marketplace' && product.seller ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onOpenSeller?.(product.seller!.slug);
              }}
              style={{
                border: '1px solid var(--info-border)',
                backgroundColor: 'var(--info-bg)',
                color: 'var(--text-main)',
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                cursor: 'pointer'
              }}
              title="View Seller Storefront"
            >
              🏪 {product.seller.shopName}
            </button>
          ) : (
            <span style={{
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--accent-light)',
              color: 'var(--accent-primary)',
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '999px'
            }}>
              Official Store
            </span>
          )}
          {product.brand && product.brand !== 'PokémonLife' && (
            <span style={{
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--well-bg)',
              color: 'var(--text-secondary)',
              fontSize: '0.68rem',
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: '999px'
            }}>
              {product.brand}
            </span>
          )}
          {product.productCondition && product.productCondition !== 'New' && (
            <span style={{
              border: '1px solid var(--strength-border)',
              backgroundColor: 'var(--strength-bg)',
              color: 'var(--strength-text)',
              fontSize: '0.68rem',
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: '999px'
            }}>
              {product.productCondition}
            </span>
          )}
        </div>

        <p style={{
          fontSize: '0.82rem',
          color: 'var(--text-secondary)',
          margin: '0 0 1rem',
          lineHeight: '1.4',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden'
        }}>
          {product.description}
        </p>

        <div className="poke-product-footer">
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
              <span className="poke-product-price">${product.price.toFixed(2)}</span>
              {product.originalPrice && (
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                  ${product.originalPrice.toFixed(2)}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.7rem', color: !product.inStock ? 'var(--weakness-text)' : (isLowStock ? '#D97706' : '#10B981'), fontWeight: 700 }}>
              {!product.inStock ? t('store.outOfStock') : (isLowStock ? `🔥 ${stockQty} ${t('store.onlyLeft')}` : t('store.inStockReady'))}
            </div>
          </div>

          <button 
            type="button"
            className="poke-btn poke-btn-primary poke-btn-sm"
            onClick={e => {
              if (hasMultipleSizes && !product.isCustom) {
                e.stopPropagation();
                onSelect(product);
                return;
              }
              onAddToCart(product, e);
            }}
            disabled={!product.inStock}
            title={product.isCustom ? 'Design & Order Custom Card' : (hasMultipleSizes ? 'Choose size / variant' : 'Add to shopping cart')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            {product.isCustom ? (
              <>{t('store.customize')}</>
            ) : hasMultipleSizes ? (
              <>{t('store.options')}</>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                {t('store.add')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
