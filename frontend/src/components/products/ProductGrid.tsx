import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Product, ProductFilterState, ProductSourceFilter, ProductSectionFilter } from '../../types/product';
import { marketplaceApi } from '../../services/marketplaceApi';
import { ProductCard } from './ProductCard';
import { ProductFilter } from './ProductFilter';
import { ProductDetailModal } from './ProductDetailModal';
import { SellerStorefrontModal } from './SellerStorefrontModal';
import { CustomCardCreatorModal } from '../cards/CustomCardCreatorModal';
import { useI18n } from '../../i18n/I18nContext';

const TRADING_CARD_SHELVES: { title: string; subtitle: string; categories: string[] }[] = [
  {
    title: 'Featured Trading Cards',
    subtitle: 'Pokémon TCG & Fantasy Trading Card singles verified for condition and authenticity.',
    categories: ['Trading Cards']
  },
  {
    title: 'Booster Packs and Boxes',
    subtitle: 'Factory-sealed English & Japanese booster packs and display boxes.',
    categories: ['Booster Packs', 'Booster Boxes']
  },
  {
    title: 'Card Protection',
    subtitle: 'Tournament matte sleeves, 35pt rigid top loaders, and UV-blocking magnetic holders.',
    categories: ['Card Sleeves', 'Top Loaders', 'Magnetic Card Holders']
  },
  {
    title: 'Card Storage',
    subtitle: 'Zippered archival 9-pocket binders, corrugated boxes, and convertible deck cases.',
    categories: ['Card Binders and Albums', 'Card Storage Boxes', 'Deck Boxes']
  },
  {
    title: 'Card Display',
    subtitle: 'Multi-tier collector stands and magnetic optical-grade acrylic showcase frames.',
    categories: ['Card Display Stands', 'Acrylic Display Frames']
  },
  {
    title: 'Playmats and Accessories',
    subtitle: 'Stitched-edge playmats, penny sleeves, dividers, and grading prep kits.',
    categories: ['Trading Card Playmats', 'Card Collecting Accessories']
  },
  {
    title: 'Custom Cards',
    subtitle: 'Design your own original trading card in Custom Card Creator and order studio prints.',
    categories: ['Custom Printed Cards']
  }
];

interface ProductGridProps {
  onAddToCart: (
    product: Product,
    qty?: number,
    selectedSize?: string,
    customOptions?: { customCardId?: number; customFinish?: string }
  ) => Promise<boolean> | boolean | void;
  onOpenCart: () => void;
  isAuthenticated?: boolean;
  onOpenMyOrders?: () => void;
  onOpenSignIn?: () => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  onAddToCart,
  onOpenCart,
  isAuthenticated,
  onOpenMyOrders,
  onOpenSignIn
}) => {
  const { t } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [officialCount, setOfficialCount] = useState(0);
  const [marketplaceCount, setMarketplaceCount] = useState(0);
  const [tradingCardCount, setTradingCardCount] = useState(0);
  const [merchandiseCount, setMerchandiseCount] = useState(0);
  const [availableBrands, setAvailableBrands] = useState<string[]>([]);
  const [availableConditions, setAvailableConditions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ProductFilterState>({
    category: 'All',
    search: '',
    sortBy: 'featured',
    inStockOnly: false,
    source: 'All',
    section: 'All',
    brand: 'All',
    condition: 'All',
    minPrice: '',
    maxPrice: ''
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [storefrontSlug, setStorefrontSlug] = useState<string | null>(null);
  const [customCreatorOpen, setCustomCreatorOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem('pokemonlife_wishlist_v1');
      const parsed = raw ? (JSON.parse(raw) as number[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const filterBarRef = useRef<HTMLDivElement | null>(null);

  const toggleWishlist = (productId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setWishlistIds(prev => {
      const next = prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem('pokemonlife_wishlist_v1', JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  };

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await marketplaceApi.getCatalogProducts({
        source: filter.source ?? 'All',
        section: filter.section ?? 'All',
        category: filter.category,
        brand: filter.brand,
        condition: filter.condition,
        minPrice: filter.minPrice,
        maxPrice: filter.maxPrice,
        search: filter.search,
        inStockOnly: filter.inStockOnly,
        sortBy: filter.sortBy,
        page,
        pageSize: 48
      });
      setProducts(res.products);
      setTotalCount(res.totalCount);
      setOfficialCount(res.officialCount);
      setMarketplaceCount(res.marketplaceCount);
      setTradingCardCount(res.tradingCardCount ?? 0);
      setMerchandiseCount(res.merchandiseCount ?? 0);
      setAvailableBrands(res.availableBrands ?? []);
      setAvailableConditions(res.availableConditions ?? []);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load product catalog.');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    void loadProducts();

    const handleProductsChange = () => {
      void loadProducts();
    };

    window.addEventListener('pokemonlife_products_changed', handleProductsChange);
    return () => {
      window.removeEventListener('pokemonlife_products_changed', handleProductsChange);
    };
  }, [loadProducts]);

  const handleFilterChange = (next: ProductFilterState) => {
    setPage(1);
    setFilter(next);
  };

  const handleSourceSwitch = (source: ProductSourceFilter) => {
    setPage(1);
    setFilter(prev => ({ ...prev, source }));
  };

  const handleSectionSwitch = (section: ProductSectionFilter) => {
    setPage(1);
    setFilter(prev => ({ ...prev, section, category: 'All', brand: 'All', condition: 'All' }));
  };

  const handleCardAddToCart = async (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.isCustom || product.category === 'Custom Printed Cards') {
      setCustomCreatorOpen(true);
      return;
    }
    const ok = await onAddToCart(product, 1);
    if (ok !== false) {
      showToast(`Added "${product.title}" to cart!`);
    }
  };

  const handleModalAddToCart = async (product: Product, qty: number, selectedSize?: string): Promise<boolean> => {
    const ok = await onAddToCart(product, qty, selectedSize);
    if (ok !== false) {
      showToast(`Added ${qty}x "${product.title}" (${selectedSize || 'Standard'}) to cart!`);
      return true;
    }
    return false;
  };

  const handleCustomPrintAdd = async (
    product: Product,
    qty: number,
    selectedSize: string,
    customOptions: { customCardId: number; customFinish: string }
  ): Promise<boolean> => {
    const ok = await onAddToCart(product, qty, selectedSize, customOptions);
    if (ok !== false) {
      showToast(`Added ${qty}x Custom Printed Card (${selectedSize} • ${customOptions.customFinish}) to cart!`);
      return true;
    }
    return false;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  const currentSource = filter.source ?? 'All';
  const currentSection = filter.section ?? 'All';
  const showTradingCardShelves =
    currentSection === 'TradingCards' &&
    filter.category === 'All' &&
    !filter.search.trim() &&
    (filter.brand || 'All') === 'All' &&
    (filter.condition || 'All') === 'All' &&
    !filter.minPrice &&
    !filter.maxPrice &&
    page === 1;

  return (
    <div>
      {/* Hero Banner & Unified Marketplace + Trading Cards Navigation */}
      <div style={{
        marginBottom: '1.25rem',
        padding: '1.65rem 1.85rem',
        background: 'linear-gradient(135deg, rgba(239, 83, 80, 0.12) 0%, rgba(59, 130, 246, 0.08) 100%)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-lg)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.55rem' }}>
              {t('store.badge')}
            </div>
            <h1 style={{ fontSize: '1.9rem', fontWeight: 800, margin: '0 0 0.35rem', color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
              {t('store.title')}
            </h1>
            <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.94rem', maxWidth: '720px', lineHeight: 1.5 }}>
              {t('store.subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="poke-btn poke-btn-primary poke-btn-sm"
              onClick={() => setCustomCreatorOpen(true)}
            >
              {t('store.customCreator')}
            </button>
            <button
              type="button"
              className={`poke-btn poke-btn-sm ${currentSource === 'All' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
              onClick={() => handleSourceSwitch('All')}
            >
              {t('store.all')} ({totalCount})
            </button>
            <button
              type="button"
              className={`poke-btn poke-btn-sm ${currentSource === 'Official' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
              onClick={() => handleSourceSwitch('Official')}
            >
              {t('store.official')} ({officialCount})
            </button>
            <button
              type="button"
              className={`poke-btn poke-btn-sm ${currentSource === 'Marketplace' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
              onClick={() => handleSourceSwitch('Marketplace')}
            >
              {t('store.marketplace')} ({marketplaceCount})
            </button>
            <button
              type="button"
              className={`poke-btn poke-btn-sm ${wishlistOnly ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
              onClick={() => setWishlistOnly(v => !v)}
            >
              {t('store.saved')} ({wishlistIds.length})
            </button>
            {isAuthenticated && onOpenMyOrders && (
              <button
                type="button"
                className="poke-btn poke-btn-secondary poke-btn-sm"
                onClick={onOpenMyOrders}
              >
                {t('nav.myOrders')}
              </button>
            )}
          </div>
        </div>

        {/* Section Switcher: All Store vs Dedicated Trading Cards Store vs Merchandise */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px dashed var(--border-color)' }}>
          <button
            type="button"
            className={`poke-filter-pill ${currentSection === 'All' ? 'active' : ''}`}
            onClick={() => handleSectionSwitch('All')}
          >
            {t('store.allSections')}
          </button>
          <button
            type="button"
            className={`poke-filter-pill ${currentSection === 'TradingCards' ? 'active' : ''}`}
            onClick={() => handleSectionSwitch('TradingCards')}
          >
            {t('store.tcgSection')} ({currentSection === 'TradingCards' ? totalCount : tradingCardCount})
          </button>
          <button
            type="button"
            className={`poke-filter-pill ${currentSection === 'Merchandise' ? 'active' : ''}`}
            onClick={() => handleSectionSwitch('Merchandise')}
          >
            {t('store.merchSection')} ({currentSection === 'Merchandise' ? totalCount : merchandiseCount})
          </button>
        </div>
      </div>

      {/* Dedicated Trading Card Store Hero & Shelf Shortcut Strip */}
      {currentSection === 'TradingCards' && (
        <div style={{
          marginBottom: '1.25rem',
          padding: '1.15rem 1.35rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent-primary)', textTransform: 'uppercase' }}>
              Trading Card Collector Hub
            </div>
            <div style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Pokémon TCG, Fantasy Trading Cards, Sleeves, Binders &amp; Studio Custom Prints
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="poke-btn poke-btn-primary poke-btn-sm"
              onClick={() => setCustomCreatorOpen(true)}
            >
              ✨ Launch Custom Card Creator
            </button>
            <button
              type="button"
              className="poke-btn poke-btn-secondary poke-btn-sm"
              onClick={() => handleFilterChange({ ...filter, category: 'All', brand: 'All', condition: 'All', search: '', minPrice: '', maxPrice: '' })}
            >
              View All Shelves
            </button>
          </div>
        </div>
      )}

      {/* Filter Component */}
      <div ref={filterBarRef}>
        <ProductFilter
          filter={filter}
          onChange={handleFilterChange}
          totalResults={wishlistOnly ? products.filter(p => wishlistIds.includes(p.id)).length : totalCount}
          availableBrands={availableBrands}
          availableConditions={availableConditions}
        />
      </div>

      {/* Trust & Shipping Guarantee Strip (Amazon / Shopee style) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '0.55rem',
        marginBottom: '1rem',
        padding: '0.65rem 0.9rem',
        backgroundColor: 'var(--card-bg)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-md)',
        fontSize: '0.78rem',
        color: 'var(--text-secondary)',
        fontWeight: 600
      }}>
        <div>{t('store.trustFreeShip')}</div>
        <div>{t('store.trustAuth')}</div>
        <div>{t('store.trustCod')}</div>
        <div>{t('store.trustProtected')}</div>
      </div>

      {/* Active Filter Chips Bar */}
      {(filter.category !== 'All' || (filter.brand && filter.brand !== 'All') || (filter.condition && filter.condition !== 'All') || filter.minPrice || filter.maxPrice || filter.inStockOnly || wishlistOnly || filter.search.trim()) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Active filters:</span>
          {filter.search.trim() && (
            <button type="button" className="pb-mini-btn" onClick={() => handleFilterChange({ ...filter, search: '' })}>
              Search: “{filter.search.trim()}” ✕
            </button>
          )}
          {filter.category !== 'All' && (
            <button type="button" className="pb-mini-btn" onClick={() => handleFilterChange({ ...filter, category: 'All' })}>
              {filter.category} ✕
            </button>
          )}
          {filter.brand && filter.brand !== 'All' && (
            <button type="button" className="pb-mini-btn" onClick={() => handleFilterChange({ ...filter, brand: 'All' })}>
              Brand: {filter.brand} ✕
            </button>
          )}
          {filter.condition && filter.condition !== 'All' && (
            <button type="button" className="pb-mini-btn" onClick={() => handleFilterChange({ ...filter, condition: 'All' })}>
              Condition: {filter.condition} ✕
            </button>
          )}
          {(filter.minPrice || filter.maxPrice) && (
            <button type="button" className="pb-mini-btn" onClick={() => handleFilterChange({ ...filter, minPrice: '', maxPrice: '' })}>
              Price: {filter.minPrice ? `$${filter.minPrice}` : '$0'}–{filter.maxPrice ? `$${filter.maxPrice}` : '∞'} ✕
            </button>
          )}
          {filter.inStockOnly && (
            <button type="button" className="pb-mini-btn" onClick={() => handleFilterChange({ ...filter, inStockOnly: false })}>
              In Stock Only ✕
            </button>
          )}
          {wishlistOnly && (
            <button type="button" className="pb-mini-btn" onClick={() => setWishlistOnly(false)}>
              ♥ Saved Only ✕
            </button>
          )}
          <button
            type="button"
            className="pb-mini-btn"
            style={{ color: 'var(--accent-primary)', borderColor: 'var(--accent-primary)' }}
            onClick={() => {
              setWishlistOnly(false);
              handleFilterChange({
                category: 'All', search: '', sortBy: 'featured', inStockOnly: false,
                source: 'All', section: 'All', brand: 'All', condition: 'All', minPrice: '', maxPrice: ''
              });
            }}
          >
            Clear all
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--text-secondary)' }}>
          <div style={{ width: '36px', height: '36px', border: '3px solid var(--border-color)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem' }}></div>
          <p style={{ fontWeight: 600 }}>Loading unified catalog...</p>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="poke-card" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--weakness-text)' }}>
          <p style={{ margin: '0 0 1rem', fontWeight: 700 }}>{error}</p>
          <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => void loadProducts()}>
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && products.length === 0 && (
        <div style={{ textAlign: 'center', padding: '4rem 1.5rem', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🔍</div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 0.5rem' }}>
            No products matched your filters
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0 0 1.25rem' }}>
            Try switching Store sections, clearing Brand/Condition filters, or resetting search terms.
          </p>
          <button
            type="button"
            className="poke-btn poke-btn-secondary poke-btn-sm"
            onClick={() => handleFilterChange({
              category: 'All',
              search: '',
              sortBy: 'featured',
              inStockOnly: false,
              source: 'All',
              section: 'All',
              brand: 'All',
              condition: 'All',
              minPrice: '',
              maxPrice: ''
            })}
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Grouped Trading Card Shelves OR Unified Product Grid */}
      {!loading && !error && products.length > 0 && showTradingCardShelves && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {TRADING_CARD_SHELVES.map(shelf => {
            const shelfProducts = products.filter(p => shelf.categories.includes(p.category));
            if (shelfProducts.length === 0) return null;
            return (
              <section key={shelf.title}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.75rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.45rem' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      {shelf.title}
                    </h2>
                    <p style={{ margin: '0.15rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {shelf.subtitle}
                    </p>
                  </div>
                  {shelf.title === 'Custom Cards' && (
                    <button
                      type="button"
                      className="poke-btn poke-btn-primary poke-btn-sm"
                      onClick={() => setCustomCreatorOpen(true)}
                    >
                      ✨ Open Custom Card Creator
                    </button>
                  )}
                </div>

                <div className="poke-card-grid">
                  {shelfProducts
                    .filter(p => !wishlistOnly || wishlistIds.includes(p.id))
                    .map(product => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={setSelectedProduct}
                      onAddToCart={handleCardAddToCart}
                      onOpenSeller={slug => setStorefrontSlug(slug)}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Standard Flat Grid */}
      {!loading && !error && products.length > 0 && !showTradingCardShelves && (
        <>
          <div className="poke-card-grid">
            {products
              .filter(p => !wishlistOnly || wishlistIds.includes(p.id))
              .map(product => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={setSelectedProduct}
                onAddToCart={handleCardAddToCart}
                onOpenSeller={slug => setStorefrontSlug(slug)}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={toggleWishlist}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', alignItems: 'center', marginTop: '1.5rem' }}>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                Previous
              </button>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>Page {page} of {totalPages}</span>
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          allProducts={products}
          onSelectRelated={p => setSelectedProduct(p)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleModalAddToCart}
          onOpenSeller={slug => setStorefrontSlug(slug)}
          onOpenCustomCardCreator={() => setCustomCreatorOpen(true)}
        />
      )}

      {/* Public Seller Storefront Modal */}
      <SellerStorefrontModal
        sellerSlug={storefrontSlug}
        onClose={() => setStorefrontSlug(null)}
        onSelectProduct={p => setSelectedProduct(p)}
        onAddToCart={(p, qty) => onAddToCart(p, qty)}
      />

      {/* Custom Card Creator Modal */}
      <CustomCardCreatorModal
        isOpen={customCreatorOpen}
        onClose={() => setCustomCreatorOpen(false)}
        isAuthenticated={Boolean(isAuthenticated)}
        onOpenSignIn={() => {
          setCustomCreatorOpen(false);
          onOpenSignIn?.();
        }}
        onAddCustomPrintToCart={handleCustomPrintAdd}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          backgroundColor: 'var(--text-main)',
          color: 'var(--bg-main)',
          padding: '0.85rem 1.25rem',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-modal)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          zIndex: 3000,
          animation: 'slideUp 0.25s ease'
        }}>
          <span style={{ fontSize: '1.1rem' }}>🛍️</span>
          <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{toastMessage}</span>
          <button
            type="button"
            onClick={onOpenCart}
            className="poke-btn poke-btn-primary poke-btn-sm"
            style={{ marginLeft: '6px', padding: '3px 10px', fontSize: '0.78rem' }}
          >
            View Cart
          </button>
        </div>
      )}
    </div>
  );
};
