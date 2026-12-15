import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { Product, ProductCategory, ProductFormData } from '../../types/product';
import { productsApi } from '../../services/productsApi';
import { ProductFormModal } from './ProductFormModal';

interface ProductManagementProps {
  onNavigateToStore: () => void;
  onCartUpdated?: () => void;
}

export const ProductManagement: React.FC<ProductManagementProps> = ({
  onNavigateToStore,
  onCartUpdated
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const categories = productsApi.getCategories();

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await productsApi.getProducts();
      setProducts(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();

    const handleProductsChange = () => {
      loadProducts();
    };

    window.addEventListener('pokemonlife_products_changed', handleProductsChange);
    return () => {
      window.removeEventListener('pokemonlife_products_changed', handleProductsChange);
    };
  }, [loadProducts]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchCat = selectedCategory === 'All' || p.category.toLowerCase() === selectedCategory.toLowerCase();
      const s = search.trim().toLowerCase();
      const matchSearch = !s || 
        p.title.toLowerCase().includes(s) ||
        p.category.toLowerCase().includes(s) ||
        p.description.toLowerCase().includes(s) ||
        (p.featuredPokemon && p.featuredPokemon.toLowerCase().includes(s));
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, search]);

  // Stats
  const stats = useMemo(() => {
    const total = products.length;
    const inStock = products.filter(p => p.inStock).length;
    const customCount = products.filter(p => p.isCustom).length;
    const categoriesUsed = new Set(products.map(p => p.category)).size;
    return { total, inStock, customCount, categoriesUsed };
  }, [products]);

  // Handlers
  const handleOpenAdd = () => {
    setEditingProduct(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const handleSaveProduct = async (formData: ProductFormData, editId?: number) => {
    if (editId) {
      await productsApi.updateProduct(editId, formData);
      showToast(`Product #${editId} "${formData.title}" updated successfully!`);
    } else {
      const created = await productsApi.addProduct(formData);
      showToast(`Product "${created.title}" created successfully!`);
    }
    await loadProducts();
    if (onCartUpdated) onCartUpdated();
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    const id = deletingProduct.id;
    const title = deletingProduct.title;
    const success = await productsApi.deleteProduct(id);
    if (success) {
      showToast(`Product "${title}" has been deleted.`);
      await loadProducts();
      if (onCartUpdated) onCartUpdated();
    }
    setDeletingProduct(null);
  };

  const handleConfirmReset = async () => {
    await productsApi.resetToDefaults();
    showToast('Product catalog reset to default 12 items!');
    await loadProducts();
    if (onCartUpdated) onCartUpdated();
    setIsResetConfirmOpen(false);
  };

  return (
    <div style={{ paddingBottom: '3rem' }}>
      {/* Toast Notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          backgroundColor: 'var(--text-main)',
          color: 'var(--bg-main)',
          padding: '12px 20px',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-modal)',
          zIndex: 3000,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.9rem',
          fontWeight: 700,
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          {toastMessage}
        </div>
      )}

      {/* Header & Disclaimer */}
      <div style={{ marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.75rem' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              Store Administrator Portal
            </div>
            <h1 style={{ fontSize: '1.95rem', fontWeight: 800, margin: '0.35rem 0 0', color: 'var(--text-main)' }}>
              Product Management
            </h1>
            <p style={{ color: 'var(--text-secondary)', margin: '0.25rem 0 0', fontSize: '0.95rem' }}>
              Add, edit, inventory-manage, and organize merchandise products for the PokémonLife Store.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button
              type="button"
              className="poke-btn poke-btn-secondary"
              onClick={onNavigateToStore}
              title="Switch to customer facing storefront"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              View Public Store
            </button>
            <button
              type="button"
              className="poke-btn poke-btn-primary"
              onClick={handleOpenAdd}
              style={{ padding: '0.65rem 1.25rem', fontWeight: 800 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Add New Product
            </button>
          </div>
        </div>

        {/* Security & Prototype Disclaimer Notice */}
        <div style={{
          backgroundColor: 'var(--info-bg)',
          border: '1px solid var(--info-border)',
          borderRadius: 'var(--radius-md)',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <span style={{ fontSize: '1.3rem' }}>⚠️</span>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: '1.45' }}>
            <strong>Frontend Prototype Mode:</strong> Giao diện quản lý này lưu trữ dữ liệu tại <code>localStorage</code> của trình duyệt và cập nhật tức thì lên Cửa hàng công khai. Đây là bước kiểm thử chức năng giao diện, chưa phải lớp bảo mật thực tế. Hệ thống Authentication & Admin Authorization (RBAC) sẽ được tích hợp tại backend ASP.NET Core ở giai đoạn kế tiếp.
          </div>
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1rem',
        marginBottom: '1.5rem'
      }}>
        <div style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.1rem', boxShadow: 'var(--shadow-subtle)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Total Products</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.25rem' }}>{stats.total}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>In active catalog</div>
        </div>

        <div style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.1rem', boxShadow: 'var(--shadow-subtle)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>In Stock</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10B981', marginTop: '0.25rem' }}>{stats.inStock}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Ready to order</div>
        </div>

        <div style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.1rem', boxShadow: 'var(--shadow-subtle)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Custom Added</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '0.25rem' }}>{stats.customCount}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Added by administrator</div>
        </div>

        <div style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.1rem', boxShadow: 'var(--shadow-subtle)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Categories</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.25rem' }}>{stats.categoriesUsed}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Across {categories.length - 1} departments</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="poke-filter-bar" style={{ marginBottom: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        <div className="poke-search-box" style={{ flex: '1 1 280px' }}>
          <svg className="poke-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            type="text"
            className="poke-search-input"
            placeholder="Search products by title, category, Pokémon inspiration..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{ position: 'absolute', right: '12px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              &times;
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="poke-filter-pills" style={{ overflowX: 'auto', flexWrap: 'wrap' }}>
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              className={`poke-filter-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Reset Catalog button */}
        <button
          type="button"
          className="poke-btn poke-btn-secondary poke-btn-sm"
          onClick={() => setIsResetConfirmOpen(true)}
          title="Restore catalog to original 12 merchandise products"
          style={{ marginLeft: 'auto', fontSize: '0.78rem' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
          Reset to Default 12
        </button>
      </div>

      {/* Product List Table / Grid */}
      <div style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden', boxShadow: 'var(--shadow-card)' }}>
        {loading ? (
          <div style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <div className="poke-spinner" style={{ margin: '0 auto 1rem' }}></div>
            Loading product management inventory...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: '0 auto 1rem', display: 'block', color: 'var(--text-muted)' }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)', fontSize: '1.15rem' }}>No products match your filter</h3>
            <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem' }}>Try clearing the search or category filter, or create a new product.</p>
            <button type="button" className="poke-btn poke-btn-primary" onClick={handleOpenAdd}>
              + Add New Product
            </button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--well-bg)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <th style={{ padding: '0.85rem 1.25rem', width: '70px' }}>Item</th>
                  <th style={{ padding: '0.85rem 1.25rem' }}>Product Name & Details</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Category</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Price (USD)</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Stock</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Badge / Source</th>
                  <th style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p, idx) => (
                  <tr 
                    key={p.id}
                    style={{ 
                      borderBottom: idx === filteredProducts.length - 1 ? 'none' : '1px solid var(--border-color)',
                      transition: 'background-color 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--well-bg)'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    {/* Thumbnail */}
                    <td style={{ padding: '0.85rem 1.25rem' }}>
                      <div style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--well-bg)'
                      }}>
                        <img
                          src={p.image}
                          alt={p.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={e => {
                            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80';
                          }}
                        />
                      </div>
                    </td>

                    {/* Title & Specs */}
                    <td style={{ padding: '0.85rem 1.25rem' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.95rem', marginBottom: '0.2rem' }}>
                        {p.title}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                        <span>ID: #{p.id}</span>
                        <span>•</span>
                        <span>{p.productType}</span>
                        {p.featuredPokemon && (
                          <>
                            <span>•</span>
                            <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                              Inspiration: {p.featuredPokemon} {p.pokemonDexNumber && `(${p.pokemonDexNumber})`}
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    {/* Category */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        backgroundColor: 'var(--well-bg)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--text-secondary)'
                      }}>
                        {p.category}
                      </span>
                    </td>

                    {/* Price */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ fontWeight: 800, color: 'var(--accent-primary)', fontSize: '1.05rem' }}>
                        ${p.price.toFixed(2)}
                      </div>
                      {p.originalPrice && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                          ${p.originalPrice.toFixed(2)}
                        </div>
                      )}
                    </td>

                    {/* Stock */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      {p.inStock ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          color: '#10B981',
                          fontWeight: 700,
                          fontSize: '0.82rem'
                        }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10B981' }}></span>
                          In Stock ({p.stockCount ?? 15})
                        </span>
                      ) : (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          color: 'var(--weakness-text)',
                          fontWeight: 700,
                          fontSize: '0.82rem'
                        }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--weakness-border)' }}></span>
                          Out of Stock
                        </span>
                      )}
                    </td>

                    {/* Badge & Source */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                        {p.badge && (
                          <span style={{
                            padding: '1px 6px',
                            backgroundColor: 'var(--accent-light)',
                            color: 'var(--accent-primary)',
                            borderRadius: '3px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            textTransform: 'uppercase'
                          }}>
                            {p.badge}
                          </span>
                        )}
                        <span style={{
                          fontSize: '0.72rem',
                          color: p.isCustom ? 'var(--accent-primary)' : 'var(--text-muted)',
                          fontWeight: p.isCustom ? 700 : 500
                        }}>
                          {p.isCustom ? '★ Custom (Admin)' : 'Core Sample'}
                        </span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="poke-btn poke-btn-secondary poke-btn-sm"
                          onClick={() => handleOpenEdit(p)}
                          title={`Edit product #${p.id}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="poke-btn poke-btn-secondary poke-btn-sm"
                          onClick={() => setDeletingProduct(p)}
                          title={`Delete product #${p.id}`}
                          style={{ color: 'var(--weakness-text)', borderColor: 'var(--border-color)' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT PRODUCT */}
      <ProductFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
        editProduct={editingProduct}
      />

      {/* MODAL: CONFIRM DELETE */}
      {deletingProduct && (
        <div className="poke-modal-overlay" onClick={() => setDeletingProduct(null)} style={{ zIndex: 2500 }}>
          <div 
            className="poke-modal"
            onClick={e => e.stopPropagation()}
            style={{ maxWidth: '440px', padding: '1.75rem', textAlign: 'center' }}
          >
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              backgroundColor: 'var(--weakness-bg)',
              color: 'var(--weakness-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem'
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            </div>

            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Delete Product?
            </h3>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.5', margin: '0 0 1.5rem' }}>
              Are you sure you want to delete <strong>"{deletingProduct.title}"</strong> (ID: #{deletingProduct.id})? This will immediately remove it from the public store catalog and clear it from any active customer carts.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                onClick={() => setDeletingProduct(null)}
                style={{ minWidth: '100px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="poke-btn"
                onClick={handleConfirmDelete}
                style={{
                  minWidth: '120px',
                  backgroundColor: 'var(--weakness-border)',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: 700
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRM RESET TO DEFAULTS */}
      {isResetConfirmOpen && (
        <div className="poke-modal-overlay" onClick={() => setIsResetConfirmOpen(false)} style={{ zIndex: 2500 }}>
          <div 
            className="poke-modal"
            onClick={e => e.stopPropagation()}
            style={{ maxWidth: '440px', padding: '1.75rem', textAlign: 'center' }}
          >
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              backgroundColor: 'var(--info-bg)',
              color: 'var(--info-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem'
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
            </div>

            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Reset to 12 Core Products?
            </h3>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.5', margin: '0 0 1.5rem' }}>
              This will restore the original 12 merchandise products and reset any custom modifications or additions in your local storage.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                onClick={() => setIsResetConfirmOpen(false)}
                style={{ minWidth: '100px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="poke-btn poke-btn-primary"
                onClick={handleConfirmReset}
                style={{ minWidth: '120px' }}
              >
                Reset Catalog
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};