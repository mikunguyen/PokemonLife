import React, { useState, useEffect, useCallback } from 'react';
import type {
  SellerCategory,
  SellerProductItem,
  SellerProductPayload,
  SellerProductsListResponse
} from '../../types/marketplace';
import { marketplaceApi } from '../../services/marketplaceApi';
import { formatVnDateTime } from '../../services/adminOrdersApi';

interface SellerProductsPanelProps {
  mode: 'products' | 'add-product' | 'inventory';
  categories: SellerCategory[];
  onSwitchMode: (mode: 'products' | 'add-product' | 'inventory') => void;
  onSummaryChange?: (summary: SellerProductsListResponse['summary']) => void;
}

const getApprovalBadgeStyle = (status: string): React.CSSProperties => {
  switch (status) {
    case 'Approved':
      return { backgroundColor: 'var(--strength-bg)', color: 'var(--strength-text)', border: '1px solid var(--strength-border)' };
    case 'Pending':
      return { backgroundColor: 'var(--info-bg)', color: '#1D4ED8', border: '1px solid var(--info-border)' };
    case 'Rejected':
    case 'Suspended':
      return { backgroundColor: 'var(--weakness-bg)', color: 'var(--weakness-text)', border: '1px solid var(--weakness-border)' };
    default:
      return { backgroundColor: 'var(--well-bg)', color: 'var(--text-main)', border: '1px solid var(--border-color)' };
  }
};

export const SellerProductsPanel: React.FC<SellerProductsPanelProps> = ({
  mode,
  categories,
  onSwitchMode,
  onSummaryChange
}) => {
  const [data, setData] = useState<SellerProductsListResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  // Add / Edit Product Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Apparel');
  const [productType, setProductType] = useState('Artisan');
  const [price, setPrice] = useState('25');
  const [originalPrice, setOriginalPrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('10');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [material, setMaterial] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [availableSizes, setAvailableSizes] = useState('');
  const [featuredPokemon, setFeaturedPokemon] = useState('');
  const [pokemonDexNumber, setPokemonDexNumber] = useState('');
  const [saving, setSaving] = useState(false);

  // Inventory inline state
  const [inventoryEdits, setInventoryEdits] = useState<Record<number, { qty: number; inStock: boolean }>>({});
  const [historyItem, setHistoryItem] = useState<SellerProductItem | null>(null);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 4000);
  };

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketplaceApi.sellerGetProducts({
        approvalStatus: mode === 'inventory' ? 'All' : statusFilter,
        search,
        pageSize: 50
      });
      setData(res);
      onSummaryChange?.(res.summary);
      const map: Record<number, { qty: number; inStock: boolean }> = {};
      for (const p of res.products) {
        map[p.id] = { qty: p.stockCount, inStock: p.inStock };
      }
      setInventoryEdits(map);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load your products.', false);
    } finally {
      setLoading(false);
    }
  }, [mode, statusFilter, search, onSummaryChange]);

  useEffect(() => {
    if (mode !== 'add-product' || editingId === null) {
      void loadProducts();
    }
  }, [mode, editingId, loadProducts]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory(categories[0]?.name || 'Apparel');
    setProductType('Artisan');
    setPrice('25');
    setOriginalPrice('');
    setStockQuantity('10');
    setImageUrl('');
    setDescription('');
    setMaterial('');
    setDimensions('');
    setAvailableSizes('');
    setFeaturedPokemon('');
    setPokemonDexNumber('');
  };

  const startEdit = (item: SellerProductItem) => {
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setProductType(item.productType);
    setPrice(String(item.price));
    setOriginalPrice(item.originalPrice ? String(item.originalPrice) : '');
    setStockQuantity(String(item.stockCount));
    setImageUrl(item.imageUrl);
    setDescription(item.description);
    setMaterial(item.material || '');
    setDimensions(item.dimensions || '');
    setAvailableSizes(item.availableSizes || '');
    setFeaturedPokemon(item.featuredPokemon || '');
    setPokemonDexNumber(item.pokemonDexNumber || '');
    onSwitchMode('add-product');
  };

  const handleSaveProduct = async (submitForReview: boolean) => {
    setSaving(true);
    try {
      const payload: SellerProductPayload = {
        name: name.trim(),
        category,
        productType,
        price: Number(price),
        originalPrice: originalPrice.trim() ? Number(originalPrice) : null,
        stockQuantity: Number(stockQuantity),
        imageUrl: imageUrl.trim(),
        description: description.trim(),
        material: material.trim() || undefined,
        dimensions: dimensions.trim() || undefined,
        availableSizes: availableSizes.trim() || undefined,
        featuredPokemon: featuredPokemon.trim() || undefined,
        pokemonDexNumber: pokemonDexNumber.trim() || undefined,
        submitForReview
      };

      if (editingId != null) {
        await marketplaceApi.sellerUpdateProduct(editingId, payload);
        showToast(submitForReview ? 'Listing updated and submitted for moderation.' : 'Draft updated.', true);
      } else {
        await marketplaceApi.sellerCreateProduct(payload);
        showToast(submitForReview ? 'Product created and queued for Admin moderation!' : 'Saved as Draft.', true);
      }

      resetForm();
      onSwitchMode('products');
      await loadProducts();
      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInventory = async (id: number) => {
    const entry = inventoryEdits[id];
    if (!entry) return;
    try {
      await marketplaceApi.sellerUpdateInventory(id, entry.qty, entry.inStock);
      showToast(`Inventory updated for product #${id}.`, true);
      await loadProducts();
      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Inventory update failed.', false);
    }
  };

  const handleSubmitDraft = async (id: number) => {
    try {
      await marketplaceApi.sellerSubmitProductForReview(id);
      showToast('Submitted for Admin moderation review.', true);
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submit failed.', false);
    }
  };

  const handleDelete = async (id: number, title: string) => {
    if (!window.confirm(`Delete product "${title}" from your store?`)) return;
    try {
      await marketplaceApi.sellerDeleteProduct(id);
      showToast(`Deleted "${title}".`, true);
      await loadProducts();
      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {toast && (
        <div style={{
          padding: '0.8rem 1rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: toast.ok ? 'var(--strength-bg)' : 'var(--weakness-bg)',
          color: toast.ok ? 'var(--strength-text)' : 'var(--weakness-text)',
          border: `1px solid ${toast.ok ? 'var(--strength-border)' : 'var(--weakness-border)'}`,
          fontWeight: 600
        }}>
          {toast.text}
        </div>
      )}

      {/* ADD / EDIT PRODUCT FORM */}
      {mode === 'add-product' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {editingId ? `Edit Marketplace Product #${editingId}` : 'Add New Marketplace Product'}
            </h2>
            {editingId && (
              <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
          </div>
          <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            New or modified listings enter <strong>Pending</strong> moderation before appearing on the public Marketplace. Sellers cannot self-approve listings.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Product Name *</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={name} onChange={e => setName(e.target.value)} placeholder="Charizard Artisan Keycap" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Category *</label>
              <select className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={category} onChange={e => setCategory(e.target.value)}>
                {categories.map(c => <option key={c.slug} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Product Type</label>
              <select className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={productType} onChange={e => setProductType(e.target.value)}>
                <option value="Artisan">Artisan</option>
                <option value="Original">Original</option>
                <option value="Limited Edition">Limited Edition</option>
                <option value="Collab">Collab</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Price (USD) *</label>
              <input type="number" step="0.01" min="0.01" className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={price} onChange={e => setPrice(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Compare-at Price (Optional)</label>
              <input type="number" step="0.01" className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={originalPrice} onChange={e => setOriginalPrice(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Initial Stock *</label>
              <input type="number" min="0" className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={stockQuantity} onChange={e => setStockQuantity(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Image URL *</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://..." />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Available Sizes (Comma-separated)</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={availableSizes} onChange={e => setAvailableSizes(e.target.value)} placeholder="S, M, L or Standard" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Material</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={material} onChange={e => setMaterial(e.target.value)} placeholder="Resin / Cotton / Enamel" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Featured Pokémon</label>
              <input className="poke-search-input" style={{ paddingLeft: '0.75rem' }} value={featuredPokemon} onChange={e => setFeaturedPokemon(e.target.value)} placeholder="Gengar" />
            </div>
          </div>

          <div style={{ marginTop: '0.85rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--text-main)' }}>Description (min 10 chars) *</label>
            <textarea className="poke-search-input" style={{ padding: '0.75rem', minHeight: '85px' }} value={description} onChange={e => setDescription(e.target.value)} />
          </div>

          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="poke-btn poke-btn-secondary" disabled={saving} onClick={() => void handleSaveProduct(false)}>
              Save as Draft
            </button>
            <button type="button" className="poke-btn poke-btn-primary" disabled={saving} onClick={() => void handleSaveProduct(true)}>
              {saving ? 'Saving...' : 'Submit for Moderation'}
            </button>
          </div>
        </div>
      )}

      {/* PRODUCTS LIST & MODERATION TRACKER */}
      {mode === 'products' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', flex: 1 }}>
              <input
                className="poke-search-input"
                style={{ paddingLeft: '0.75rem', maxWidth: '250px' }}
                placeholder="Search my products..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <select className="poke-search-input" style={{ paddingLeft: '0.75rem', maxWidth: '170px' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
            <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={() => { resetForm(); onSwitchMode('add-product'); }}>
              + Add Product
            </button>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading your catalog...</div>
          ) : !data || data.products.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No products in your store yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.6rem' }}>Product</th>
                    <th style={{ padding: '0.6rem' }}>Category</th>
                    <th style={{ padding: '0.6rem' }}>Price</th>
                    <th style={{ padding: '0.6rem' }}>Stock</th>
                    <th style={{ padding: '0.6rem' }}>Moderation</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <img src={p.imageUrl} alt={p.name} style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{p.name}</div>
                            {p.rejectionReason && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--weakness-text)' }}>Reason: {p.rejectionReason}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem' }}>{p.category}</td>
                      <td style={{ padding: '0.6rem', fontWeight: 700 }}>${p.price.toFixed(2)}</td>
                      <td style={{ padding: '0.6rem' }}>{p.stockCount}</td>
                      <td style={{ padding: '0.6rem' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', ...getApprovalBadgeStyle(p.approvalStatus) }}>
                          {p.approvalStatus}
                        </span>
                      </td>
                      <td style={{ padding: '0.6rem', textAlign: 'right', display: 'flex', gap: '0.35rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => setHistoryItem(p)}>
                          Log
                        </button>
                        {p.approvalStatus !== 'Suspended' && (
                          <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" onClick={() => startEdit(p)}>
                            Edit
                          </button>
                        )}
                        {(p.approvalStatus === 'Draft' || p.approvalStatus === 'Rejected') && (
                          <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={() => void handleSubmitDraft(p.id)}>
                            Submit
                          </button>
                        )}
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ color: 'var(--weakness-text)' }} onClick={() => void handleDelete(p.id, p.name)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* INVENTORY MANAGEMENT */}
      {mode === 'inventory' && (
        <div className="poke-card" style={{ padding: '1.35rem', borderRadius: 'var(--radius-lg)' }}>
          <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)' }}>Inventory Management</h2>
          <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Update stock quantities directly without re-triggering content moderation.
          </p>
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading inventory...</div>
          ) : !data || data.products.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No products to manage inventory for.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '0.6rem' }}>Product</th>
                    <th style={{ padding: '0.6rem' }}>Status</th>
                    <th style={{ padding: '0.6rem' }}>Stock Quantity</th>
                    <th style={{ padding: '0.6rem' }}>In Stock</th>
                    <th style={{ padding: '0.6rem', textAlign: 'right' }}>Save</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map(p => {
                    const edit = inventoryEdits[p.id] ?? { qty: p.stockCount, inStock: p.inStock };
                    return (
                      <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '0.6rem', fontWeight: 700, color: 'var(--text-main)' }}>{p.name}</td>
                        <td style={{ padding: '0.6rem' }}>{p.approvalStatus}</td>
                        <td style={{ padding: '0.6rem' }}>
                          <input
                            type="number"
                            min="0"
                            className="poke-search-input"
                            style={{ paddingLeft: '0.65rem', width: '100px' }}
                            value={edit.qty}
                            onChange={e => setInventoryEdits(prev => ({ ...prev, [p.id]: { ...edit, qty: Number(e.target.value) } }))}
                          />
                        </td>
                        <td style={{ padding: '0.6rem' }}>
                          <input
                            type="checkbox"
                            checked={edit.inStock}
                            onChange={e => setInventoryEdits(prev => ({ ...prev, [p.id]: { ...edit, inStock: e.target.checked } }))}
                          />
                        </td>
                        <td style={{ padding: '0.6rem', textAlign: 'right' }}>
                          <button type="button" className="poke-btn poke-btn-primary poke-btn-sm" onClick={() => void handleSaveInventory(p.id)}>
                            Save Stock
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
      )}

      {/* Moderation History Modal */}
      {historyItem && (
        <div className="poke-modal-overlay" onClick={() => setHistoryItem(null)}>
          <div className="poke-modal" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => setHistoryItem(null)} aria-label="Close">&times;</button>
            <h3 style={{ margin: '0 0 0.75rem', color: 'var(--text-main)' }}>Moderation History — {historyItem.name}</h3>
            {historyItem.moderationHistory.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No moderation history entries yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.84rem' }}>
                {historyItem.moderationHistory.map(h => (
                  <div key={h.id} style={{ padding: '0.65rem', borderRadius: '6px', backgroundColor: 'var(--well-bg)', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{h.action} ({h.previousStatus ?? 'New'} → {h.newStatus})</strong>
                      <span style={{ color: 'var(--text-secondary)' }}>{formatVnDateTime(h.createdAt)}</span>
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      Actor: {h.actorRole} {h.actorUsername ? `(${h.actorUsername})` : ''} {h.reason ? `• Reason: ${h.reason}` : ''} {h.note ? `• ${h.note}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
