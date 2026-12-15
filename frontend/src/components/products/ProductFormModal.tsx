import React, { useState, useEffect } from 'react';
import type { Product, ProductCategory, ProductFormData } from '../../types/product';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: ProductFormData, editId?: number) => Promise<void>;
  editProduct?: Product | null;
}

const CATEGORIES: Exclude<ProductCategory, 'All'>[] = [
  'Apparel',
  'Phone Cases',
  'Figures & Statues',
  'Keychains & Charms',
  'Accessories',
  'Stickers & Prints'
];

const BADGES = ['', 'New', 'Best Seller', 'Limited', 'Sale', 'Popular'] as const;
const PRODUCT_TYPES = ['Original', 'Limited Edition', 'Artisan', 'Collab'] as const;

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editProduct
}) => {
  const isEdit = Boolean(editProduct);

  const [formData, setFormData] = useState<ProductFormData>({
    title: '',
    category: 'Apparel',
    productType: 'Original',
    price: 0,
    originalPrice: undefined,
    inStock: true,
    stockCount: 15,
    badge: '',
    image: '',
    description: '',
    material: '',
    dimensions: '',
    availableSizes: '',
    availableModels: '',
    featuredPokemon: '',
    pokemonDexNumber: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [imgPreviewError, setImgPreviewError] = useState(false);

  useEffect(() => {
    if (editProduct) {
      setFormData({
        title: editProduct.title || '',
        category: (CATEGORIES.includes(editProduct.category as Exclude<ProductCategory, 'All'>)
          ? editProduct.category
          : 'Apparel') as Exclude<ProductCategory, 'All'>,
        productType: editProduct.productType || 'Original',
        price: editProduct.price || 0,
        originalPrice: editProduct.originalPrice,
        inStock: editProduct.inStock ?? true,
        stockCount: editProduct.stockCount ?? 15,
        badge: editProduct.badge || '',
        image: editProduct.image || '',
        description: editProduct.description || '',
        material: editProduct.specs?.material || '',
        dimensions: editProduct.specs?.dimensions || '',
        availableSizes: editProduct.specs?.sizes?.join(', ') || '',
        availableModels: '',
        featuredPokemon: editProduct.featuredPokemon || '',
        pokemonDexNumber: editProduct.pokemonDexNumber || ''
      });
      setImgPreviewError(false);
    } else {
      setFormData({
        title: '',
        category: 'Apparel',
        productType: 'Original',
        price: 25.00,
        originalPrice: undefined,
        inStock: true,
        stockCount: 20,
        badge: 'New',
        image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80',
        description: '',
        material: 'Premium Ring-Spun Cotton',
        dimensions: 'Standard Fit',
        availableSizes: 'S, M, L, XL',
        availableModels: '',
        featuredPokemon: '',
        pokemonDexNumber: ''
      });
      setImgPreviewError(false);
    }
    setErrors({});
  }, [editProduct, isOpen]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!formData.title || formData.title.trim().length < 3) {
      errs.title = 'Product name is required (minimum 3 characters)';
    }

    if (!formData.price || formData.price <= 0 || isNaN(formData.price)) {
      errs.price = 'Price must be a valid number greater than 0';
    }

    if (formData.originalPrice !== undefined && (formData.originalPrice <= 0 || isNaN(formData.originalPrice))) {
      errs.originalPrice = 'Original price must be greater than 0 if provided';
    }

    if (!formData.category || !CATEGORIES.includes(formData.category)) {
      errs.category = 'Please select a valid category';
    }

    if (!formData.image || !formData.image.trim()) {
      errs.image = 'Product image URL is required';
    } else if (!/^https?:\/\/.+/i.test(formData.image.trim())) {
      errs.image = 'Image URL must start with http:// or https://';
    }

    if (!formData.description || formData.description.trim().length < 10) {
      errs.description = 'Description must be at least 10 characters long';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      await onSave(formData, editProduct?.id);
      onClose();
    } catch (err: unknown) {
      setErrors({ form: err instanceof Error ? err.message : 'Failed to save product' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="poke-modal-overlay" onClick={onClose} style={{ zIndex: 2200 }}>
      <div 
        className="poke-modal" 
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden'
        }}
      >
        {/* Modal Header */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--well-bg)'
        }}>
          <div>
            <div style={{ 
              fontSize: '0.75rem', 
              fontWeight: 700, 
              color: 'var(--accent-primary)', 
              textTransform: 'uppercase',
              letterSpacing: '0.05em' 
            }}>
              {isEdit ? `Editing Product #${editProduct?.id}` : 'Catalog Expansion'}
            </div>
            <h2 style={{ margin: '0.2rem 0 0', fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {isEdit ? 'Edit Product Details' : 'Add New Product'}
            </h2>
          </div>
          <button 
            type="button" 
            className="poke-modal-close" 
            style={{ position: 'static' }} 
            onClick={onClose}
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem 1.75rem', overflowY: 'auto', flex: 1 }}>
            {errors.form && (
              <div style={{
                backgroundColor: 'var(--weakness-bg)',
                border: '1px solid var(--weakness-border)',
                color: 'var(--weakness-text)',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '1.25rem',
                fontSize: '0.9rem',
                fontWeight: 600
              }}>
                {errors.form}
              </div>
            )}

            {/* SECTION 1: BASIC INFORMATION */}
            <h4 style={{ 
              fontSize: '0.85rem', 
              textTransform: 'uppercase', 
              letterSpacing: '0.05em', 
              color: 'var(--text-secondary)', 
              margin: '0 0 1rem',
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '0.4rem'
            }}>
              1. Basic Information
            </h4>

            {/* Product Title */}
            <div style={{ marginBottom: '1.1rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                Product Name <span style={{ color: 'var(--accent-primary)' }}>*</span>
              </label>
              <input
                type="text"
                className="poke-search-input"
                style={{ width: '100%', boxSizing: 'border-box' }}
                placeholder="e.g. Champion Aura Heavyweight Oversized Hoodie"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
              />
              {errors.title && <div style={{ color: 'var(--weakness-text)', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 600 }}>{errors.title}</div>}
            </div>

            {/* Category & Type */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Category <span style={{ color: 'var(--accent-primary)' }}>*</span>
                </label>
                <select
                  className="poke-search-input"
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: 'var(--card-bg)' }}
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value as ProductFormData['category'] })}
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                {errors.category && <div style={{ color: 'var(--weakness-text)', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 600 }}>{errors.category}</div>}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Product Line / Type
                </label>
                <select
                  className="poke-search-input"
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: 'var(--card-bg)' }}
                  value={formData.productType}
                  onChange={e => setFormData({ ...formData, productType: e.target.value as ProductFormData['productType'] })}
                >
                  {PRODUCT_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pricing & Stock */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1.1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Price (USD) <span style={{ color: 'var(--accent-primary)' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: 700 }}>$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box', paddingLeft: '28px' }}
                    placeholder="29.99"
                    value={formData.price || ''}
                    onChange={e => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                {errors.price && <div style={{ color: 'var(--weakness-text)', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 600 }}>{errors.price}</div>}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Original Price (USD)
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: 700 }}>$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box', paddingLeft: '28px' }}
                    placeholder="Optional (e.g. 39.99)"
                    value={formData.originalPrice !== undefined ? formData.originalPrice : ''}
                    onChange={e => setFormData({ ...formData, originalPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                  />
                </div>
                {errors.originalPrice && <div style={{ color: 'var(--weakness-text)', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 600 }}>{errors.originalPrice}</div>}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Badge Tag
                </label>
                <select
                  className="poke-search-input"
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: 'var(--card-bg)' }}
                  value={formData.badge}
                  onChange={e => setFormData({ ...formData, badge: e.target.value as ProductFormData['badge'] })}
                >
                  {BADGES.map(b => (
                    <option key={b} value={b}>{b ? b : 'No Badge'}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* In Stock Toggle & Stock Count */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '1.25rem', backgroundColor: 'var(--well-bg)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>
                <input
                  type="checkbox"
                  checked={formData.inStock}
                  onChange={e => setFormData({ ...formData, inStock: e.target.checked })}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
                In Stock & Ready to Ship
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Stock Units:</span>
                <input
                  type="number"
                  min="0"
                  className="poke-search-input"
                  style={{ width: '80px', padding: '4px 8px' }}
                  value={formData.stockCount || 0}
                  onChange={e => setFormData({ ...formData, stockCount: parseInt(e.target.value, 10) || 0 })}
                />
              </div>
            </div>

            {/* Image URL & Live Preview */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                Product Image URL <span style={{ color: 'var(--accent-primary)' }}>*</span>
              </label>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <input
                    type="url"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="https://images.unsplash.com/photo-..."
                    value={formData.image}
                    onChange={e => {
                      setFormData({ ...formData, image: e.target.value });
                      setImgPreviewError(false);
                    }}
                  />
                  {errors.image && <div style={{ color: 'var(--weakness-text)', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 600 }}>{errors.image}</div>}
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    Paste a direct HTTPS image URL from Unsplash or image host.
                  </div>
                </div>

                {/* Preview Thumbnail Box */}
                <div style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--well-bg)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {formData.image && !imgPreviewError ? (
                    <img
                      src={formData.image}
                      alt="Preview"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={() => setImgPreviewError(true)}
                    />
                  ) : (
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', padding: '4px' }}>
                      {imgPreviewError ? 'Broken Image' : 'No Image'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Description */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                Description <span style={{ color: 'var(--accent-primary)' }}>*</span>
              </label>
              <textarea
                className="poke-search-input"
                rows={3}
                style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
                placeholder="Detailed craft notes, embroidery details, fit profile, or packaging..."
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
              />
              {errors.description && <div style={{ color: 'var(--weakness-text)', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 600 }}>{errors.description}</div>}
            </div>

            {/* SECTION 2: SPECIFICATIONS & POKÉMON INSPIRATION */}
            <h4 style={{ 
              fontSize: '0.85rem', 
              textTransform: 'uppercase', 
              letterSpacing: '0.05em', 
              color: 'var(--text-secondary)', 
              margin: '0 0 1rem',
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '0.4rem'
            }}>
              2. Product Specifications & Inspiration
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Material / Fabric
                </label>
                <input
                  type="text"
                  className="poke-search-input"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                  placeholder="e.g. 100% Combed Cotton (420 GSM)"
                  value={formData.material || ''}
                  onChange={e => setFormData({ ...formData, material: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                  Dimensions / Fit Profile
                </label>
                <input
                  type="text"
                  className="poke-search-input"
                  style={{ width: '100%', boxSizing: 'border-box' }}
                  placeholder="e.g. Relaxed Boxy Streetwear Cut"
                  value={formData.dimensions || ''}
                  onChange={e => setFormData({ ...formData, dimensions: e.target.value })}
                />
              </div>
            </div>

            {/* Available Sizes / Models */}
            <div style={{ marginBottom: '1.1rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                Available Sizes or Device Models
              </label>
              <input
                type="text"
                className="poke-search-input"
                style={{ width: '100%', boxSizing: 'border-box' }}
                placeholder="Comma separated: S, M, L, XL, 2XL OR iPhone 16 Pro, Galaxy S24"
                value={formData.availableSizes || ''}
                onChange={e => setFormData({ ...formData, availableSizes: e.target.value })}
              />
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                Leave blank if one-size-fits-all.
              </div>
            </div>

            {/* Pokémon Inspiration */}
            <div style={{ backgroundColor: 'var(--info-bg)', border: '1px solid var(--info-border)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '0.5rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                    Pokémon Inspiration (Optional)
                  </label>
                  <input
                    type="text"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="e.g. Lucario, Charizard, Gengar"
                    value={formData.featuredPokemon || ''}
                    onChange={e => setFormData({ ...formData, featuredPokemon: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                    National Dex Number
                  </label>
                  <input
                    type="text"
                    className="poke-search-input"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    placeholder="e.g. #0448"
                    value={formData.pokemonDexNumber || ''}
                    onChange={e => setFormData({ ...formData, pokemonDexNumber: e.target.value })}
                  />
                </div>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                ℹ️ <em>Thông tin tham khảo thiết kế cho cộng đồng người hâm mộ; không mặc nhiên mang tính cấp phép bản quyền thương hiệu từ Nintendo / Pokémon Company.</em>
              </div>
            </div>
          </div>

          {/* Modal Footer / Actions */}
          <div style={{
            padding: '1rem 1.75rem',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            backgroundColor: 'var(--well-bg)'
          }}>
            <button
              type="button"
              className="poke-btn poke-btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="poke-btn poke-btn-primary"
              disabled={saving}
              style={{ minWidth: '130px' }}
            >
              {saving ? 'Saving...' : (isEdit ? 'Save Changes' : 'Create Product')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};