import React from 'react';
import type { ProductFilterState } from '../../types/product';
import { productsApi } from '../../services/productsApi';
import { useI18n } from '../../i18n/I18nContext';

interface ProductFilterProps {
  filter: ProductFilterState;
  onChange: (newFilter: ProductFilterState) => void;
  totalResults: number;
  availableBrands?: string[];
  availableConditions?: string[];
}

export const ProductFilter: React.FC<ProductFilterProps> = ({
  filter,
  onChange,
  totalResults,
  availableBrands = [],
  availableConditions = []
}) => {
  const { t } = useI18n();
  const categories = filter.section === 'TradingCards'
    ? (['All', ...productsApi.getTradingCardCategories()] as ProductFilterState['category'][])
    : filter.section === 'Merchandise'
      ? (['All', ...productsApi.getMerchandiseCategories()] as ProductFilterState['category'][])
      : productsApi.getCategories();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
      {/* Search and Secondary Controls */}
      <div className="poke-filter-bar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        {/* Search */}
        <div className="poke-search-box" style={{ flex: '1 1 220px' }}>
          <svg className="poke-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input 
            type="text" 
            className="poke-search-input" 
            placeholder={t('store.searchPlaceholder')} 
            value={filter.search}
            onChange={e => onChange({ ...filter, search: e.target.value })}
          />
          {filter.search && (
            <button 
              type="button" 
              onClick={() => onChange({ ...filter, search: '' })}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0 6px', fontSize: '1rem' }}
            >
              &times;
            </button>
          )}
        </div>

        {/* Brand Filter */}
        {availableBrands.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}>Brand:</span>
            <select
              value={filter.brand || 'All'}
              onChange={e => onChange({ ...filter, brand: e.target.value })}
              style={{
                padding: '0.42rem 0.7rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--well-bg)',
                color: 'var(--text-main)',
                fontSize: '0.82rem',
                fontWeight: 600
              }}
            >
              <option value="All">All Brands</option>
              {availableBrands.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
        )}

        {/* Condition Filter */}
        {availableConditions.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}>Condition:</span>
            <select
              value={filter.condition || 'All'}
              onChange={e => onChange({ ...filter, condition: e.target.value })}
              style={{
                padding: '0.42rem 0.7rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--well-bg)',
                color: 'var(--text-main)',
                fontSize: '0.82rem',
                fontWeight: 600
              }}
            >
              <option value="All">All Conditions</option>
              {availableConditions.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        )}

        {/* Price Min/Max */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}>Price:</span>
          <input
            type="number"
            min={0}
            placeholder="Min $"
            value={filter.minPrice || ''}
            onChange={e => onChange({ ...filter, minPrice: e.target.value })}
            style={{
              width: '68px',
              padding: '0.4rem 0.45rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--well-bg)',
              color: 'var(--text-main)',
              fontSize: '0.8rem'
            }}
          />
          <span style={{ color: 'var(--text-muted)' }}>–</span>
          <input
            type="number"
            min={0}
            placeholder="Max $"
            value={filter.maxPrice || ''}
            onChange={e => onChange({ ...filter, maxPrice: e.target.value })}
            style={{
              width: '68px',
              padding: '0.4rem 0.45rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--well-bg)',
              color: 'var(--text-main)',
              fontSize: '0.8rem'
            }}
          />
          {[
            { label: '<$15', min: '', max: '15' },
            { label: '$15–50', min: '15', max: '50' },
            { label: '$50+', min: '50', max: '' }
          ].map(pr => {
            const active = (filter.minPrice || '') === pr.min && (filter.maxPrice || '') === pr.max;
            return (
              <button
                key={pr.label}
                type="button"
                className={`poke-filter-pill ${active ? 'active' : ''}`}
                style={{ padding: '0.25rem 0.55rem', fontSize: '0.72rem' }}
                onClick={() => onChange({ ...filter, minPrice: active ? '' : pr.min, maxPrice: active ? '' : pr.max })}
              >
                {pr.label}
              </button>
            );
          })}
        </div>

        {/* Sort selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>{t('store.sort')}:</span>
          <select 
            value={filter.sortBy}
            onChange={e => onChange({ ...filter, sortBy: e.target.value as ProductFilterState['sortBy'] })}
            style={{
              padding: '0.45rem 0.85rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--well-bg)',
              color: 'var(--text-main)',
              fontSize: '0.85rem',
              fontWeight: 600,
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            <option value="featured">Featured & Popular</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="rating">Highest Customer Rating</option>
          </select>
        </div>

        {/* In-stock toggle */}
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
          <input 
            type="checkbox"
            checked={filter.inStockOnly}
            onChange={e => onChange({ ...filter, inStockOnly: e.target.checked })}
            style={{ accentColor: 'var(--accent-primary)', width: '16px', height: '16px' }}
          />
          {t('store.inStockOnly')}
        </label>

        {/* Results Counter */}
        <span style={{ marginLeft: 'auto', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          {t('store.showing')} <strong>{totalResults}</strong> {t('store.productsWord')}
        </span>
      </div>

      {/* Category Pills */}
      <div className="poke-filter-pills" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginRight: '0.25rem' }}>{t('store.category')}:</span>
        {categories.map(cat => (
          <button 
            key={cat}
            type="button"
            className={`poke-filter-pill ${filter.category === cat ? 'active' : ''}`}
            onClick={() => onChange({ ...filter, category: cat })}
          >
            {cat}
          </button>
        ))}
      </div>
    </div>
  );
};
