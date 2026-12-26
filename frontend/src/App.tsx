import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import './App.css';
import { pokemonApi } from './services/pokemonApi';
import type {
  PokemonListItem,
  PokemonDetail,
  EvolutionStep,
  LearnableMove
} from './services/pokemonApi';
import type { Product } from './types/product';
import type { CartResponse } from './types/order';
import { userCartApi, UserApiError, getUserErrorMessage } from './services/userOrdersApi';
import { authApi } from './services/authApi';
import type { User } from './types/auth';
import { useI18n } from './i18n/I18nContext';

const ProductGrid = lazy(() => import('./components/products/ProductGrid').then(m => ({ default: m.ProductGrid })));
const CartDrawer = lazy(() => import('./components/products/CartDrawer').then(m => ({ default: m.CartDrawer })));
const ProductManagement = lazy(() => import('./components/products/ProductManagement').then(m => ({ default: m.ProductManagement })));
const AuthModal = lazy(() => import('./components/auth/AuthModal').then(m => ({ default: m.AuthModal })));
const ProfilePage = lazy(() => import('./components/account/ProfilePage').then(m => ({ default: m.ProfilePage })));
const AdminOrdersPage = lazy(() => import('./components/admin/AdminOrdersPage').then(m => ({ default: m.AdminOrdersPage })));
const CheckoutPage = lazy(() => import('./components/orders/CheckoutPage').then(m => ({ default: m.CheckoutPage })));
const MyOrdersPage = lazy(() => import('./components/orders/MyOrdersPage').then(m => ({ default: m.MyOrdersPage })));
const PokemonBuildPage = lazy(() => import('./components/build/PokemonBuildPage').then(m => ({ default: m.PokemonBuildPage })));
const SellerOnboardingPage = lazy(() => import('./components/seller/SellerOnboardingPage').then(m => ({ default: m.SellerOnboardingPage })));
const SellerCenterPage = lazy(() => import('./components/seller/SellerCenterPage').then(m => ({ default: m.SellerCenterPage })));
const AdminMarketplacePage = lazy(() => import('./components/admin/AdminMarketplacePage').then(m => ({ default: m.AdminMarketplacePage })));

const LazyTabFallback = () => (
  <div style={{ textAlign: 'center', padding: '4rem 1.5rem', color: 'var(--text-secondary)' }}>
    <div style={{ width: '36px', height: '36px', border: '3px solid var(--border-color)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 0.85rem' }} />
    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Loading module...</div>
  </div>
);

// Generation & Formats for Pokémon Build Module
const generationsList = [
  { id: 1, code: "gen1", shortName: "Gen 1", name: "Generation I", era: "Red & Blue", abbr: "RBY" },
  { id: 2, code: "gen2", shortName: "Gen 2", name: "Generation II", era: "Gold & Silver", abbr: "GSC" },
  { id: 3, code: "gen3", shortName: "Gen 3", name: "Generation III", era: "Ruby & Sapphire", abbr: "ADV" },
  { id: 4, code: "gen4", shortName: "Gen 4", name: "Generation IV", era: "Diamond & Pearl", abbr: "DPP" },
  { id: 5, code: "gen5", shortName: "Gen 5", name: "Generation V", era: "Black & White", abbr: "BW" },
  { id: 6, code: "gen6", shortName: "Gen 6", name: "Generation VI", era: "X & Y / ORAS", abbr: "XY" },
  { id: 7, code: "gen7", shortName: "Gen 7", name: "Generation VII", era: "Sun & Moon", abbr: "SM" },
  { id: 8, code: "gen8", shortName: "Gen 8", name: "Generation VIII", era: "Sword & Shield", abbr: "SS" },
  { id: 9, code: "gen9", shortName: "Gen 9", name: "Generation IX", era: "Scarlet & Violet", abbr: "SV" }
];

const allFormats = [
  { code: "ou", name: "OU", category: "Singles", minGen: 1, maxGen: 9 },
  { code: "ubers", name: "Ubers", category: "Singles", minGen: 1, maxGen: 9 },
  { code: "uu", name: "UU", category: "Singles", minGen: 1, maxGen: 9 },
  { code: "ru", name: "RU", category: "Singles", minGen: 5, maxGen: 9 },
  { code: "nu", name: "NU", category: "Singles", minGen: 3, maxGen: 9 },
  { code: "pu", name: "PU", category: "Singles", minGen: 6, maxGen: 9 },
  { code: "doubles-ou", name: "Doubles OU", category: "Doubles", minGen: 4, maxGen: 9 },
  { code: "vgc16", name: "VGC 2016", category: "VGC", minGen: 6, maxGen: 6 },
  { code: "vgc24-regh", name: "VGC 2024 Reg H", category: "VGC", minGen: 9, maxGen: 9 }
];


export default function App() {
  const { lang, setLang, t } = useI18n();
  // Theme state
  const [theme, setThemeState] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('pokemonlife_theme') as any) || 'light';
  });

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'data' | 'build' | 'products' | 'manage-products' | 'admin-orders' | 'admin-marketplace' | 'seller-apply' | 'seller-center' | 'checkout' | 'my-orders' | 'profile'>('data');

  // Pokédex state - Real API Data Only (No mock fallback)
  const [pokemonList, setPokemonList] = useState<PokemonListItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [favOnly, setFavOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Favorites
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('pokemonlife_favorites') || '[]');
    } catch {
      return [];
    }
  });

  // Selected Detail Modal
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<PokemonDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isShiny, setIsShiny] = useState(false);
  const [evolutionChain, setEvolutionChain] = useState<EvolutionStep[]>([]);

  // Move System in Detail
  const [moves, setMoves] = useState<LearnableMove[]>([]);
  const [availableVersionGroups, setAvailableVersionGroups] = useState<string[]>([]);
  const [selectedVersionGroup, setSelectedVersionGroup] = useState('scarlet-violet');
  const [moveTypeFilter, setMoveTypeFilter] = useState('All');
  const [moveCatFilter, setMoveCatFilter] = useState('All');
  const [moveMethodFilter, setMoveMethodFilter] = useState('All');
  const [moveSearch, setMoveSearch] = useState('');
  const [movesLoading, setMovesLoading] = useState(false);
  const [movesError, setMovesError] = useState<string | null>(null);

  // Build state
  const [selectedGen, setSelectedGen] = useState('gen9');
  const [selectedFormat, setSelectedFormat] = useState('ou');
  const [selectedBuildPokemon, setSelectedBuildPokemon] = useState(6);

  // Authentication state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    authApi.getMe().then(user => setCurrentUser(user));

    const handleAuthChange = (e: any) => {
      setCurrentUser(e.detail || null);
    };
    const handleProfileUpdate = (e: any) => {
      if (e.detail) {
        setCurrentUser(prev => prev ? { ...prev, email: e.detail.email } : null);
      }
    };

    window.addEventListener('pokemonlife_auth_changed', handleAuthChange);
    window.addEventListener('pokemonlife_profile_updated', handleProfileUpdate);
    return () => {
      window.removeEventListener('pokemonlife_auth_changed', handleAuthChange);
      window.removeEventListener('pokemonlife_profile_updated', handleProfileUpdate);
    };
  }, []);

  // Products & Real SQLite Cart (Synced with /api/cart when signed in)
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartMutating, setCartMutating] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartToastError, setCartToastError] = useState<string | null>(null);

  const showCartToastError = useCallback((msg: string) => {
    setCartToastError(msg);
    setTimeout(() => setCartToastError(null), 3500);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!currentUser) {
      setCart(null);
      setCartError(null);
      return;
    }
    setCartLoading(true);
    setCartError(null);
    try {
      const data = await userCartApi.getCart();
      setCart(data);
    } catch (err: unknown) {
      if (err instanceof UserApiError && err.status === 401) {
        setCart(null);
      } else {
        setCartError(getUserErrorMessage(err, 'Không thể tải giỏ hàng từ máy chủ.'));
      }
    } finally {
      setCartLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  // Synchronize cart when products are deleted or updated in Product Management
  useEffect(() => {
    const handleCartSync = () => {
      void refreshCart();
    };
    window.addEventListener('pokemonlife_cart_changed', handleCartSync);
    return () => {
      window.removeEventListener('pokemonlife_cart_changed', handleCartSync);
    };
  }, [refreshCart]);

  // Available formats for selected generation
  const activeFormats = useMemo(() => {
    const genObj = generationsList.find(g => g.code === selectedGen);
    const genNum = genObj ? genObj.id : 9;
    return allFormats.filter(f => genNum >= f.minGen && genNum <= f.maxGen);
  }, [selectedGen]);

  // Theme effect
  useEffect(() => {
    try {
      localStorage.setItem('pokemonlife_theme', theme);
    } catch {}

    let resolved = theme;
    if (theme === 'system') {
      resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-resolved-theme', resolved);
  }, [theme]);

  // Fetch real Pokémon list from backend API
  const loadPokemonList = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const res = await pokemonApi.getPokemonList({
        search: search.trim() || undefined,
        type: selectedType !== 'All' ? selectedType : undefined,
        page,
        pageSize: 24
      });

      let items = res.data || [];
      if (favOnly) {
        items = items.filter(p => favorites.includes(p.id));
      }
      setPokemonList(items);
      setTotalPages(res.totalPages || 1);
      setTotalCount(res.totalCount || items.length);
    } catch (err: any) {
      setPokemonList([]);
      setListError(err.message || 'Unable to connect to Pokémon API.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedType, page, favOnly, favorites]);

  useEffect(() => {
    loadPokemonList();
  }, [loadPokemonList]);

  // Fetch Pokémon Detail & Evolutions
  const loadPokemonDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    setDetailError(null);
    setIsShiny(false);
    try {
      const data = await pokemonApi.getPokemonById(id);
      setDetail(data);

      // Load Evolution Chain
      try {
        const evoRes = await pokemonApi.getPokemonEvolution(id);
        setEvolutionChain(evoRes.evolutions || []);
      } catch (evoErr) {
        setEvolutionChain([]);
      }
    } catch (err: any) {
      setDetail(null);
      setDetailError(err.message || `Failed to load details for Pokémon #${id}`);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadPokemonDetail(selectedId);
    } else {
      setDetail(null);
      setDetailError(null);
      setMoves([]);
    }
  }, [selectedId, loadPokemonDetail]);

  // Fetch Moves for selected Pokémon
  const loadMoves = useCallback(async (id: number) => {
    setMovesLoading(true);
    setMovesError(null);
    try {
      const res = await pokemonApi.getPokemonMoves(id, {
        versionGroup: selectedVersionGroup !== 'All' ? selectedVersionGroup : undefined,
        type: moveTypeFilter !== 'All' ? moveTypeFilter : undefined,
        category: moveCatFilter !== 'All' ? moveCatFilter : undefined,
        method: moveMethodFilter !== 'All' ? moveMethodFilter : undefined,
        search: moveSearch.trim() || undefined
      });

      setMoves(res.moves || []);
      if (res.availableVersionGroups && res.availableVersionGroups.length > 0) {
        setAvailableVersionGroups(res.availableVersionGroups);
      }
    } catch (err: any) {
      setMoves([]);
      setMovesError(err.message || 'Failed to load legal moveset.');
    } finally {
      setMovesLoading(false);
    }
  }, [selectedVersionGroup, moveTypeFilter, moveCatFilter, moveMethodFilter, moveSearch]);

  useEffect(() => {
    if (selectedId) {
      loadMoves(selectedId);
    }
  }, [selectedId, loadMoves]);

  // Favorites toggle
  const toggleFav = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    let updated: number[];
    if (favorites.includes(id)) {
      updated = favorites.filter(f => f !== id);
    } else {
      updated = [...favorites, id];
    }
    setFavorites(updated);
    try {
      localStorage.setItem('pokemonlife_favorites', JSON.stringify(updated));
    } catch {}
  };

  // Play Pokémon Cry Audio
  const playCry = (url?: string) => {
    if (!url) return;
    try {
      const audio = new Audio(url);
      audio.volume = 0.5;
      audio.play();
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  };

  // Cart Actions (Backend SQLite API)
  const handleAddToCart = async (
    product: Product,
    qty: number = 1,
    selectedSize?: string,
    customOptions?: { customCardId?: number; customFinish?: string }
  ): Promise<boolean> => {
    if (!currentUser) {
      setAuthModalOpen(true);
      showCartToastError('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
      return false;
    }
    setCartMutating(true);
    setCartError(null);
    try {
      await userCartApi.addToCart(product.id, qty, selectedSize, customOptions);
      await refreshCart();
      return true;
    } catch (err: unknown) {
      const msg = getUserErrorMessage(err, 'Không thể thêm sản phẩm vào giỏ hàng.');
      showCartToastError(msg);
      return false;
    } finally {
      setCartMutating(false);
    }
  };

  const handleUpdateCartQty = async (cartItemId: number, newQty: number) => {
    setCartMutating(true);
    setCartError(null);
    try {
      if (newQty <= 0) {
        await userCartApi.removeCartItem(cartItemId);
      } else {
        await userCartApi.updateCartItem(cartItemId, newQty);
      }
      await refreshCart();
    } catch (err: unknown) {
      setCartError(getUserErrorMessage(err, 'Không thể cập nhật số lượng.'));
    } finally {
      setCartMutating(false);
    }
  };

  const handleRemoveCartItem = async (cartItemId: number) => {
    setCartMutating(true);
    setCartError(null);
    try {
      await userCartApi.removeCartItem(cartItemId);
      await refreshCart();
    } catch (err: unknown) {
      setCartError(getUserErrorMessage(err, 'Không thể xóa sản phẩm khỏi giỏ.'));
    } finally {
      setCartMutating(false);
    }
  };

  const handleClearCart = async () => {
    setCartMutating(true);
    setCartError(null);
    try {
      await userCartApi.clearCart();
      await refreshCart();
    } catch (err: unknown) {
      setCartError(getUserErrorMessage(err, 'Không thể xóa toàn bộ giỏ hàng.'));
    } finally {
      setCartMutating(false);
    }
  };

  const totalCartCount = cart?.totalItemCount ?? 0;

  const typesList = ["All", "Fire", "Water", "Grass", "Electric", "Fighting", "Poison", "Ghost", "Dragon", "Fairy", "Steel", "Rock", "Dark", "Normal"];

  return (
    <div className="poke-app-root">
      {/* 1. Header & Navigation */}
      <header className="poke-navbar">
        <div className="poke-nav-container">
          <div className="poke-brand" onClick={() => setActiveTab('data')}>
            <span className="poke-brand-icon"></span>
            POKÉMON<span>LIFE</span>
          </div>

          <ul className="poke-nav-links">
            <li>
              <button 
                className={`poke-nav-btn ${activeTab === 'data' ? 'active' : ''}`}
                onClick={() => setActiveTab('data')}
              >
                {t('nav.data')}
              </button>
            </li>
            <li>
              <button 
                className={`poke-nav-btn ${activeTab === 'build' ? 'active' : ''}`}
                onClick={() => setActiveTab('build')}
              >
                {t('nav.build')}
              </button>
            </li>
            <li>
              <button 
                className={`poke-nav-btn ${activeTab === 'products' ? 'active' : ''}`}
                onClick={() => setActiveTab('products')}
              >
                {t('nav.products')}
              </button>
            </li>
          </ul>

          <div className="poke-nav-right">
            {/* Language Switcher: EN / VI */}
            <div className="poke-theme-switcher" role="group" aria-label="Language switcher">
              <button
                type="button"
                className={`poke-theme-btn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => setLang('en')}
                title="English"
                style={{ fontSize: '0.7rem', fontWeight: 800, padding: '4px 7px', width: 'auto' }}
              >
                EN
              </button>
              <button
                type="button"
                className={`poke-theme-btn ${lang === 'vi' ? 'active' : ''}`}
                onClick={() => setLang('vi')}
                title="Tiếng Việt"
                style={{ fontSize: '0.7rem', fontWeight: 800, padding: '4px 7px', width: 'auto' }}
              >
                VI
              </button>
            </div>

            {/* Theme Switcher: Sun (Light), Moon (Dark), Monitor (System) */}
            <div className="poke-theme-switcher" role="group" aria-label="Theme mode switcher">
              <button 
                type="button"
                className={`poke-theme-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => setThemeState('light')}
                title="Light Theme"
                aria-label="Light Theme"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              </button>
              <button 
                type="button"
                className={`poke-theme-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => setThemeState('dark')}
                title="Dark Theme"
                aria-label="Dark Theme"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              </button>
              <button 
                type="button"
                className={`poke-theme-btn ${theme === 'system' ? 'active' : ''}`}
                onClick={() => setThemeState('system')}
                title="System Default"
                aria-label="System Default"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
              </button>
            </div>

            {/* Shopping Cart Pill */}
            <button className="poke-cart-btn" onClick={() => setCartOpen(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              <span>{t('nav.cart')}</span>
              <span className="poke-cart-badge">{totalCartCount}</span>
            </button>

            {/* My Orders & Seller Navigation (for authenticated users) */}
            {currentUser && (
              <>
                <button
                  type="button"
                  className={`poke-btn ${activeTab === 'my-orders' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    borderRadius: 'var(--radius-full)'
                  }}
                  onClick={() => setActiveTab('my-orders')}
                  title="Xem lịch sử đơn hàng của tôi"
                >
                  <span>📦 {t('nav.myOrders')}</span>
                </button>
                {currentUser.isApprovedSeller ? (
                  <button
                    type="button"
                    className={`poke-btn ${activeTab === 'seller-center' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '0.4rem 0.75rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      borderRadius: 'var(--radius-full)'
                    }}
                    onClick={() => setActiveTab('seller-center')}
                    title="Open Seller Center"
                  >
                    <span>🏪 {t('nav.sellerCenter')}</span>
                  </button>
                ) : currentUser.role !== 'Admin' && (
                  <button
                    type="button"
                    className={`poke-btn ${activeTab === 'seller-apply' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '0.4rem 0.75rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      borderRadius: 'var(--radius-full)'
                    }}
                    onClick={() => setActiveTab('seller-apply')}
                    title="Apply to sell on PokémonLife Marketplace"
                  >
                    <span>{t('nav.becomeSeller')}</span>
                  </button>
                )}
              </>
            )}

            {/* User Account / Sign In Pill */}
            {currentUser ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  className={`poke-btn ${activeTab === 'profile' ? 'poke-btn-primary' : 'poke-btn-secondary'}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    borderRadius: 'var(--radius-full)'
                  }}
                  onClick={() => setActiveTab(activeTab === 'profile' ? 'products' : 'profile')}
                  title={`Signed in as ${currentUser.username} (${currentUser.role}) - Click to view Trainer Profile`}
                >
                  <span style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    backgroundColor: activeTab === 'profile' ? '#FFFFFF' : (currentUser.role === 'Admin' ? 'var(--accent-primary)' : 'var(--info-border)'),
                    color: activeTab === 'profile' ? 'var(--accent-primary)' : '#FFFFFF',
                    fontSize: '0.7rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800
                  }}>
                    {currentUser.username[0]?.toUpperCase() || 'U'}
                  </span>
                  <span>{currentUser.username}</span>
                  {currentUser.role === 'Admin' && (
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '1px 5px',
                      borderRadius: '4px',
                      backgroundColor: activeTab === 'profile' ? 'rgba(255,255,255,0.25)' : 'var(--accent-light)',
                      color: activeTab === 'profile' ? '#FFFFFF' : 'var(--accent-primary)',
                      fontWeight: 800
                    }}>
                      ADMIN
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className="poke-btn poke-btn-secondary"
                  style={{
                    padding: '0.4rem 0.5rem',
                    fontSize: '0.82rem',
                    borderRadius: 'var(--radius-full)'
                  }}
                  onClick={() => setAuthModalOpen(true)}
                  title="Account Settings & Quick Sign Out"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                  </svg>
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="poke-btn poke-btn-secondary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  borderRadius: 'var(--radius-full)'
                }}
                onClick={() => setAuthModalOpen(true)}
                title="Sign in with your PokémonLife account"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <span>Sign In</span>
              </button>
            )}

            {/* Admin Portal Buttons (Exclusive to Authenticated Admins) */}
            {currentUser?.role === 'Admin' && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  className={`poke-admin-btn ${activeTab === 'manage-products' ? 'active' : ''}`}
                  onClick={() => setActiveTab(activeTab === 'manage-products' ? 'products' : 'manage-products')}
                  title={activeTab === 'manage-products' ? 'Exit Admin - View Public Store' : 'Open Product Management (Admin Portal)'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    backgroundColor: activeTab === 'manage-products' ? 'var(--accent-primary)' : 'var(--well-bg)',
                    color: activeTab === 'manage-products' ? '#FFFFFF' : 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-full)',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  </svg>
                  <span>Products</span>
                </button>

                <button
                  type="button"
                  className={`poke-admin-btn ${activeTab === 'admin-orders' ? 'active' : ''}`}
                  onClick={() => setActiveTab(activeTab === 'admin-orders' ? 'products' : 'admin-orders')}
                  title={activeTab === 'admin-orders' ? 'Exit Admin - View Public Store' : 'Open Order Management & Dashboard (Admin Portal)'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    backgroundColor: activeTab === 'admin-orders' ? 'var(--accent-primary)' : 'var(--well-bg)',
                    color: activeTab === 'admin-orders' ? '#FFFFFF' : 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-full)',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                    <line x1="12" y1="22.08" x2="12" y2="12"/>
                  </svg>
                  <span>Orders</span>
                </button>

                <button
                  type="button"
                  className={`poke-admin-btn ${activeTab === 'admin-marketplace' ? 'active' : ''}`}
                  onClick={() => setActiveTab(activeTab === 'admin-marketplace' ? 'products' : 'admin-marketplace')}
                  title={activeTab === 'admin-marketplace' ? 'Exit Admin - View Public Store' : 'Open Marketplace Seller Governance (Admin Portal)'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    backgroundColor: activeTab === 'admin-marketplace' ? 'var(--accent-primary)' : 'var(--well-bg)',
                    color: activeTab === 'admin-marketplace' ? '#FFFFFF' : 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-full)',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>Marketplace</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main View Area */}
      <main className="poke-main-content">
        <Suspense fallback={<LazyTabFallback />}>
        {/* ===================================================================
            TAB 1: POKÉMON DATA (ENCYCLOPEDIA)
            =================================================================== */}
        {activeTab === 'data' && (
          <div>
            <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                  Live Database Connection
                </div>
                <h1 style={{ fontSize: '1.85rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>1. Pokémon Data</h1>
                <p style={{ color: 'var(--text-secondary)', margin: '0.25rem 0 0', fontSize: '0.95rem' }}>
                  Official Pokédex database powered by backend SQLite database. Click any card to inspect Base Stats, Evolution Chain, and Legal Movesets.
                </p>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', padding: '6px 14px', borderRadius: '8px' }}>
                Showing <strong>{pokemonList.length}</strong> of {totalCount} Pokémon in Database • <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{favorites.length}</span> Favorited
              </div>
            </div>

            {/* Filter Bar */}
            <div className="poke-filter-bar">
              <div className="poke-search-box">
                <svg className="poke-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input 
                  type="text" 
                  className="poke-search-input" 
                  placeholder="Search by Pokémon name or #number..." 
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1); }}
                />
              </div>

              <div className="poke-filter-pills">
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginRight: '0.35rem' }}>Type:</span>
                {typesList.map(t => (
                  <button 
                    key={t}
                    type="button"
                    className={`poke-filter-pill ${selectedType === t ? 'active' : ''}`}
                    onClick={() => { setSelectedType(t); setPage(1); }}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button 
                  type="button"
                  className={`poke-filter-pill ${favOnly ? 'active' : ''}`}
                  onClick={() => setFavOnly(!favOnly)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--accent-primary)" stroke="var(--accent-primary)" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                  Favorites Only
                </button>
                {(search || selectedType !== 'All' || favOnly) && (
                  <button 
                    type="button" 
                    className="poke-btn poke-btn-secondary poke-btn-sm"
                    onClick={() => { setSearch(''); setSelectedType('All'); setFavOnly(false); setPage(1); }}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Error State */}
            {listError && (
              <div style={{ backgroundColor: 'var(--weakness-bg)', border: '1px solid var(--weakness-border)', color: 'var(--weakness-text)', padding: '1.25rem', borderRadius: '10px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>Backend Connection Error:</strong> {listError}
                  <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>Make sure the ASP.NET Core backend is running and serving `/api/pokemon`.</div>
                </div>
                <button 
                  type="button" 
                  className="poke-btn poke-btn-primary poke-btn-sm" 
                  onClick={loadPokemonList}
                >
                  Retry Connection
                </button>
              </div>
            )}

            {/* Loading State */}
            {loading && !listError && (
              <div style={{ textAlign: 'center', padding: '3.5rem', color: 'var(--text-secondary)' }}>
                <div style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem' }}></div>
                <p style={{ fontWeight: 600 }}>Loading Pokémon records from database...</p>
              </div>
            )}

            {/* Empty State */}
            {!loading && !listError && pokemonList.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3.5rem', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '12px' }}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" style={{ margin: '0 auto 1rem' }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <h3 style={{ margin: '0 0 0.5rem', color: 'var(--text-main)' }}>No Pokémon Found</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto 1.25rem' }}>
                  No records match your search query "{search}" or type filter "{selectedType}".
                </p>
                <button 
                  type="button" 
                  className="poke-btn poke-btn-secondary poke-btn-sm"
                  onClick={() => { setSearch(''); setSelectedType('All'); setFavOnly(false); setPage(1); }}
                >
                  Clear All Filters
                </button>
              </div>
            )}

            {/* POKÉMON LISTING CARDS GRID
                IMPORTANT: Base Stats are strictly hidden on the cards! Only Artwork, Number, Name, Types, and Favorite button. */}
            {!loading && !listError && pokemonList.length > 0 && (
              <div className="poke-card-grid">
                {pokemonList.map(p => (
                  <div 
                    key={p.id} 
                    className="poke-card poke-listing-card"
                    onClick={() => setSelectedId(p.id)}
                  >
                    <div className="poke-card-header">
                      <span className="poke-number">{p.pokedexNumber}</span>
                      <button 
                        type="button" 
                        className={`poke-fav-btn ${favorites.includes(p.id) ? 'active' : ''}`}
                        onClick={e => toggleFav(e, p.id)}
                        title="Save to Favorites"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                        </svg>
                      </button>
                    </div>

                    {/* 1. Artwork */}
                    <div className="poke-card-image-wrap">
                      <img src={p.artworkUrl || p.spriteFrontDefault} alt={p.name} className="poke-card-image" loading="lazy" />
                    </div>

                    {/* 2. Name */}
                    <h3 className="poke-card-title">{p.name}</h3>

                    {/* Alternate Form Indicator (when search matches an alternate form) */}
                    {p.isDefault === false && (
                      <div style={{ marginTop: '0.2rem', marginBottom: '0.35rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                        <span style={{ 
                          fontSize: '0.7rem', 
                          fontWeight: 700, 
                          backgroundColor: p.isMega ? 'rgba(147, 51, 234, 0.12)' : (p.isBattleOnly ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.12)'),
                          color: p.isMega ? '#7e22ce' : (p.isBattleOnly ? '#dc2626' : '#2563eb'),
                          padding: '2px 8px',
                          borderRadius: '10px',
                          border: '1px solid currentColor'
                        }}>
                          {p.isMega ? 'Mega Evolution' : (p.isBattleOnly ? 'Gigantamax / Battle Form' : (p.formName ? `${p.formName} Form` : 'Alternate Form'))}
                        </span>
                        {p.basePokemonName && p.basePokemonName.toLowerCase() !== p.name.toLowerCase() && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                            Form of <strong style={{ color: 'var(--text-main)' }}>{p.basePokemonName}</strong>
                          </span>
                        )}
                      </div>
                    )}

                    {/* 3. Types */}
                    <div className="poke-type-badges">
                      {p.types.map(t => (
                        <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`}>{t}</span>
                      ))}
                    </div>

                    {/* Footer CTA */}
                    <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      <span>View Full Analysis</span>
                      <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>&rarr;</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="poke-pagination">
                <button 
                  className="poke-page-btn" 
                  disabled={page <= 1}
                  onClick={() => setPage(prev => Math.max(prev - 1, 1))}
                >
                  &larr; Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(pNum => (
                  <button 
                    key={pNum}
                    className={`poke-page-btn ${page === pNum ? 'active' : ''}`}
                    onClick={() => setPage(pNum)}
                  >
                    {pNum}
                  </button>
                ))}
                <button 
                  className="poke-page-btn" 
                  disabled={page >= totalPages}
                  onClick={() => setPage(prev => Math.min(prev + 1, totalPages))}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 2: POKÉMON BUILD (GENERATION & COMPETITIVE FORMATS)
            =================================================================== */}
        {activeTab === 'build' && (
          <div>
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                Competitive Meta & Builds
              </div>
              <h1 style={{ fontSize: '1.85rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>2. Pokémon Build & Strategy</h1>
              <p style={{ color: 'var(--text-secondary)', margin: '0.25rem 0 0', fontSize: '0.95rem' }}>
                Smogon Strategy Dex format organization. Select Generation & Competitive Tier to view optimized EV spreads, movesets and teammate synergies.
              </p>
            </div>

            {/* 1. Generation Selector (9-button grid: Gen 1 to Gen 9) */}
            <div className="poke-gen-selector">
              {generationsList.map(g => (
                <div 
                  key={g.code}
                  className={`poke-gen-btn ${selectedGen === g.code ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedGen(g.code);
                    if (g.id <= 3) {
                      setSelectedFormat(`gen${g.id}ou`);
                    } else {
                      const validFormats = allFormats.filter(f => g.id >= f.minGen && g.id <= f.maxGen);
                      if (!validFormats.some(f => f.code === selectedFormat)) {
                        setSelectedFormat(validFormats[0]?.code || 'ou');
                      }
                    }
                  }}
                >
                  <div style={{ fontSize: '0.85rem', fontWeight: 800 }}>{g.shortName}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{g.abbr}</div>
                </div>
              ))}
            </div>

            {['gen1', 'gen2', 'gen3'].includes(selectedGen) ? (
              <PokemonBuildPage
                currentUser={currentUser}
                selectedGenNum={Number(selectedGen.replace('gen', ''))}
                selectedFormat={selectedFormat}
                onSelectFormat={fmt => setSelectedFormat(fmt)}
                onSwitchGenAndFormat={(genNum, fmt) => {
                  setSelectedGen(`gen${genNum}`);
                  setSelectedFormat(fmt);
                }}
              />
            ) : (
              <>
                {/* 2. Format Navigation Bar (OU / Ubers / UU / RU / NU / PU / Doubles / VGC) */}
                <div className="poke-format-bar">
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginRight: '0.5rem' }}>Formats:</span>
                  {activeFormats.map(f => (
                    <button 
                      key={f.code}
                      type="button"
                      className={`poke-format-pill ${selectedFormat === f.code ? 'active' : ''}`}
                      onClick={() => setSelectedFormat(f.code)}
                    >
                      {f.name}
                    </button>
                  ))}
                </div>

                {/* Active Context Banner */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.75rem 1.25rem', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>
                      Active Context: <strong style={{ color: 'var(--accent-primary)' }}>{generationsList.find(g => g.code === selectedGen)?.name}</strong> • Tier: <strong>{selectedFormat.toUpperCase()}</strong>
                    </span>
                    <select 
                      value={selectedBuildPokemon}
                      onChange={e => setSelectedBuildPokemon(Number(e.target.value))}
                      style={{ padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                    >
                      <option value={6}>Charizard (#0006)</option>
                      <option value={445}>Garchomp (#0445)</option>
                      <option value={448}>Lucario (#0448)</option>
                      <option value={94}>Gengar (#0094)</option>
                    </select>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '3px 8px', borderRadius: '4px', backgroundColor: 'var(--info-bg)', color: 'var(--info-border)' }}>
                      Hybrid Recommended
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      96.4% Confidence Indicator
                    </span>
                  </div>
                </div>

                {/* Build Strategy Sheet */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                  {/* Build Overview */}
                  <div className="poke-card" style={{ padding: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                      <img 
                        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${selectedBuildPokemon}.png`} 
                        alt="Build Pokémon" 
                        style={{ width: '80px', height: '80px', objectFit: 'contain' }} 
                      />
                      <div>
                        <h2 style={{ margin: 0, fontSize: '1.4rem', color: 'var(--text-main)' }}>Charizard</h2>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Special Wallbreaker / Sun Sweeper</span>
                      </div>
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Recommended Spread</div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginTop: '0.25rem' }}>
                        <strong>Item:</strong> Choice Specs • <strong>Ability:</strong> Solar Power
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                        <strong>Nature:</strong> Timid (+Spe, -Atk) • <strong>EVs:</strong> 252 SpA / 4 SpD / 252 Spe
                      </div>
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Recommended Moveset</div>
                      <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem', fontSize: '0.88rem', color: 'var(--text-main)' }}>
                        <li><strong>Slot 1:</strong> Fire Blast (STAB wallbreaker under Harsh Sun)</li>
                        <li><strong>Slot 2:</strong> Air Slash (Secondary Flying STAB with flinch chance)</li>
                        <li><strong>Slot 3:</strong> Solar Beam (Immediate 120 BP coverage against Water/Ground)</li>
                        <li><strong>Slot 4:</strong> Focus Blast (High-velocity coverage for Heatran & Kingambit)</li>
                      </ul>
                    </div>

                    <div style={{ backgroundColor: 'var(--well-bg)', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                      <strong style={{ color: 'var(--accent-primary)' }}>Why this build:</strong> Stacks Solar Power's 1.5x Sp. Atk boost with Choice Specs to secure essential OHKOs against premier physical walls in {selectedGen.toUpperCase()} {selectedFormat.toUpperCase()}.
                    </div>
                  </div>

                  {/* Team Synergy Suggestions */}
                  <div className="poke-card" style={{ padding: '1.5rem' }}>
                    <h3 style={{ margin: '0 0 1rem', fontSize: '1.15rem', color: 'var(--text-main)' }}>Complementary Team Synergies</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--well-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/324.png" alt="Torkoal" style={{ width: '48px', height: '48px' }} />
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>Torkoal (Drought Setter)</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Provides 8 turns of Sun with Heat Rock and uses Rapid Spin to clear Stealth Rock.</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--well-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/984.png" alt="Great Tusk" style={{ width: '48px', height: '48px' }} />
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>Great Tusk (Hazard Control)</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Spins hazards away while gaining Protosynthesis Speed boost under Harsh Sunlight.</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 3: POKÉMON PRODUCTS (ORIGINAL MERCHANDISE)
            =================================================================== */}
        {activeTab === 'products' && (
          <ProductGrid 
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            isAuthenticated={Boolean(currentUser)}
            onOpenMyOrders={() => setActiveTab('my-orders')}
            onOpenSignIn={() => setAuthModalOpen(true)}
          />
        )}

        {/* ===================================================================
            TAB 4: PRODUCT MANAGEMENT (ADMIN PORTAL)
            =================================================================== */}
        {activeTab === 'manage-products' && (
          currentUser?.role === 'Admin' ? (
            <ProductManagement
              onNavigateToStore={() => setActiveTab('products')}
              onCartUpdated={() => void refreshCart()}
            />
          ) : (
            <div style={{
              textAlign: 'center',
              padding: '4rem 1.5rem',
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              maxWidth: '540px',
              margin: '3rem auto',
              boxShadow: 'var(--shadow-card)'
            }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'var(--weakness-bg)',
                color: 'var(--weakness-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.25rem'
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 0.5rem' }}>
                Administrator Access Required
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: '1.5', margin: '0 0 1.5rem' }}>
                Product Management is restricted to verified store administrators. Please sign in with an administrator account to manage store inventory.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="poke-btn poke-btn-secondary"
                  onClick={() => setActiveTab('products')}
                >
                  Return to Store
                </button>
                <button
                  type="button"
                  className="poke-btn poke-btn-primary"
                  onClick={() => setAuthModalOpen(true)}
                >
                  Sign In as Admin
                </button>
              </div>
            </div>
          )
        )}

        {/* ===================================================================
            TAB: ADMIN ORDER MANAGEMENT & DASHBOARD
            =================================================================== */}
        {activeTab === 'admin-orders' && (
          <AdminOrdersPage
            currentUser={currentUser}
            onNavigateToStore={() => setActiveTab('products')}
            onOpenSignInModal={() => setAuthModalOpen(true)}
          />
        )}

        {/* ===================================================================
            TAB: ADMIN MARKETPLACE SELLER GOVERNANCE
            =================================================================== */}
        {activeTab === 'admin-marketplace' && (
          <AdminMarketplacePage
            currentUser={currentUser}
            onNavigateToStore={() => setActiveTab('products')}
            onOpenSignIn={() => setAuthModalOpen(true)}
          />
        )}

        {/* ===================================================================
            TAB: SELLER ONBOARDING & VERIFICATION
            =================================================================== */}
        {activeTab === 'seller-apply' && (
          <SellerOnboardingPage
            currentUser={currentUser}
            onOpenSignIn={() => setAuthModalOpen(true)}
            onOpenSellerCenter={() => setActiveTab('seller-center')}
            onSellerStateChanged={async () => {
              const refreshed = await authApi.getMe();
              setCurrentUser(refreshed);
            }}
          />
        )}

        {/* ===================================================================
            TAB: SELLER CENTER (APPROVED SELLERS ONLY)
            =================================================================== */}
        {activeTab === 'seller-center' && (
          <SellerCenterPage
            currentUser={currentUser}
            onNavigateBecomeSeller={() => setActiveTab('seller-apply')}
            onNavigateToStore={() => setActiveTab('products')}
          />
        )}

        {/* ===================================================================
            TAB: CHECKOUT (COD ORDER PLACEMENT)
            =================================================================== */}
        {activeTab === 'checkout' && (
          <CheckoutPage
            currentUser={currentUser}
            cart={cart}
            onOrderCreated={refreshCart}
            onNavigateToOrders={() => setActiveTab('my-orders')}
            onNavigateToStore={() => setActiveTab('products')}
            onOpenSignIn={() => setAuthModalOpen(true)}
          />
        )}

        {/* ===================================================================
            TAB: MY ORDERS (USER ORDER HISTORY & DETAIL)
            =================================================================== */}
        {activeTab === 'my-orders' && (
          <MyOrdersPage
            currentUser={currentUser}
            onNavigateToStore={() => setActiveTab('products')}
            onOpenSignIn={() => setAuthModalOpen(true)}
            onCartUpdated={refreshCart}
            onOpenCart={() => setCartOpen(true)}
          />
        )}

        {/* ===================================================================
            TAB 5: USER PROFILE & ACCOUNT MANAGEMENT
            =================================================================== */}
        {activeTab === 'profile' && (
          <ProfilePage
            currentUser={currentUser}
            onNavigateTab={tab => setActiveTab(tab)}
            onOpenSignIn={() => setAuthModalOpen(true)}
            onAddCustomPrintToCart={handleAddToCart}
            onLogout={async () => {
              await authApi.logout();
              setCurrentUser(null);
              setActiveTab('products');
            }}
          />
        )}
        </Suspense>
      </main>

      {/* ===================================================================
          POKÉMON DETAIL MODAL
          Contains: Official Artwork, Number, Types, Abilities, Height/Weight,
          Base Stats (EXCLUSIVELY HERE!), Evolution Chain, and Learnable Moves!
          =================================================================== */}
      {selectedId && (
        <div className="poke-modal-overlay" onClick={() => setSelectedId(null)}>
          <div className="poke-modal" onClick={e => e.stopPropagation()}>
            <button className="poke-modal-close" onClick={() => setSelectedId(null)} aria-label="Close modal">&times;</button>

            {detailLoading && (
              <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
                <div style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem' }}></div>
                <p style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Loading verified Pokémon details...</p>
              </div>
            )}

            {detailError && !detailLoading && (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
                <div style={{ color: 'var(--weakness-text)', fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                  Failed to Load Pokémon Details
                </div>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>{detailError}</p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                  <button 
                    type="button" 
                    className="poke-btn poke-btn-primary poke-btn-sm" 
                    onClick={() => loadPokemonDetail(selectedId)}
                  >
                    Retry
                  </button>
                  <button 
                    type="button" 
                    className="poke-btn poke-btn-secondary poke-btn-sm" 
                    onClick={() => setSelectedId(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {!detailLoading && !detailError && detail && (
              <div>
                {/* Header Strip */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <span className="poke-number" style={{ fontSize: '1rem' }}>{detail.pokedexNumber}</span>
                    <h2 style={{ fontSize: '2rem', fontWeight: 800, margin: '0.2rem 0', color: 'var(--text-main)' }}>{detail.name}</h2>
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{detail.species?.genus || "Pokémon Species"}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    {detail.artworkShinyUrl && (
                      <button 
                        type="button" 
                        className="poke-btn poke-btn-secondary poke-btn-sm"
                        onClick={() => setIsShiny(!isShiny)}
                      >
                        {isShiny ? 'Show Regular' : 'Show Shiny'}
                      </button>
                    )}
                    {detail.cryUrl && (
                      <button 
                        type="button" 
                        className="poke-btn poke-btn-secondary poke-btn-sm"
                        onClick={() => playCry(detail.cryUrl)}
                        title="Listen to official sound cry"
                      >
                        🔊 Sound Cry
                      </button>
                    )}
                  </div>
                </div>

                {/* Alternate Forms & Regional Varieties Selector */}
                {detail.varieties && detail.varieties.length > 1 && (
                  <div style={{ 
                    backgroundColor: 'var(--well-bg)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '12px', 
                    padding: '1rem 1.25rem', 
                    marginBottom: '1.75rem' 
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--accent-primary)', letterSpacing: '0.04em' }}>
                          Available Forms & Varieties ({detail.varieties.length})
                        </span>
                        {detail.isDefault === false && (
                          <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '10px', backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                            Base Species: <strong>{detail.basePokemonName}</strong>
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        Select any form to view individual stats, types, abilities, and artwork
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '0.65rem' }}>
                      {detail.varieties.map(v => {
                        const isActive = v.id === detail.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              if (!isActive) {
                                setSelectedId(v.id);
                              }
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.65rem',
                              padding: '0.55rem 0.75rem',
                              borderRadius: '8px',
                              border: isActive ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: isActive ? 'rgba(239, 68, 68, 0.08)' : 'var(--card-bg)',
                              cursor: isActive ? 'default' : 'pointer',
                              transition: 'all 0.15s ease',
                              textAlign: 'left',
                              color: 'inherit',
                              width: '100%',
                              boxShadow: isActive ? '0 2px 8px rgba(239, 68, 68, 0.12)' : 'none'
                            }}
                          >
                            <img 
                              src={v.artworkUrl || v.spriteFrontDefault} 
                              alt={v.name} 
                              style={{ width: '40px', height: '40px', objectFit: 'contain', flexShrink: 0 }} 
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ 
                                fontSize: '0.82rem', 
                                fontWeight: 700, 
                                color: isActive ? 'var(--accent-primary)' : 'var(--text-main)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}>
                                {v.formName || (v.isDefault ? 'Standard' : v.name)}
                              </div>
                              <div style={{ display: 'flex', gap: '3px', marginTop: '3px', flexWrap: 'wrap' }}>
                                {v.types.map(t => (
                                  <span 
                                    key={t} 
                                    className={`poke-type-badge badge-${t.toLowerCase()}`} 
                                    style={{ fontSize: '0.62rem', padding: '1px 5px', borderRadius: '4px' }}
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                            </div>
                            {isActive && (
                              <span style={{ color: 'var(--accent-primary)', fontSize: '0.85rem', fontWeight: 800 }}>✓</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Top Section: Artwork & Physical Attributes */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                  {/* Artwork Box */}
                  <div style={{ backgroundColor: 'var(--well-bg)', borderRadius: '12px', padding: '1.5rem', textAlign: 'center', border: '1px solid var(--border-color)' }}>
                    <img 
                      src={isShiny && detail.artworkShinyUrl ? detail.artworkShinyUrl : (detail.artworkUrl || detail.spriteFrontDefault)} 
                      alt={detail.name} 
                      style={{ maxWidth: '220px', maxHeight: '220px', objectFit: 'contain', filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.1))' }} 
                    />
                    <div className="poke-type-badges" style={{ justifyContent: 'center', marginTop: '1rem' }}>
                      {detail.types.map(t => (
                        <span key={t} className={`poke-type-badge badge-${t.toLowerCase()}`} style={{ padding: '0.35rem 0.85rem' }}>{t}</span>
                      ))}
                    </div>
                  </div>

                  {/* Physical & Biological Metrics */}
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 0.75rem', color: 'var(--text-main)' }}>Biological Profile</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div style={{ backgroundColor: 'var(--well-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Height</div>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>{detail.heightM.toFixed(1)} m ({(detail.heightM * 3.28084).toFixed(1)} ft)</div>
                      </div>
                      <div style={{ backgroundColor: 'var(--well-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Weight</div>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>{detail.weightKg.toFixed(1)} kg ({(detail.weightKg * 2.20462).toFixed(1)} lbs)</div>
                      </div>
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Abilities</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        {detail.abilities.map(a => (
                          <div key={a.name} style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>
                            <strong>{a.name}</strong> {a.isHidden && <span style={{ color: 'var(--accent-primary)', fontSize: '0.75rem', fontWeight: 700 }}>(Hidden)</span>}
                            {a.description && <span style={{ color: 'var(--text-secondary)' }}> — {a.description}</span>}
                          </div>
                        ))}
                      </div>
                    </div>

                    {detail.species?.flavorText && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', backgroundColor: 'var(--well-bg)', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)', margin: 0, lineHeight: 1.5 }}>
                        "{detail.species.flavorText}"
                      </p>
                    )}
                  </div>
                </div>

                {/* ===================================================================
                    BASE STATS SECTION
                    Strictly located on the individual detail page!
                    =================================================================== */}
                <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>Base Stats (Official Attributes)</h3>
                    <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--accent-primary)' }}>Total: {detail.baseStats.total}</span>
                  </div>

                  <div style={{ maxWidth: '600px' }}>
                    {[
                      { name: 'HP', val: detail.baseStats.hp, color: '#FF5959' },
                      { name: 'Attack', val: detail.baseStats.attack, color: '#F5AC78' },
                      { name: 'Defense', val: detail.baseStats.defense, color: '#FAE078' },
                      { name: 'Sp. Atk', val: detail.baseStats.specialAttack, color: '#9DB7F5' },
                      { name: 'Sp. Def', val: detail.baseStats.specialDefense, color: '#A7DB8D' },
                      { name: 'Speed', val: detail.baseStats.speed, color: '#FA92B2' }
                    ].map(st => (
                      <div key={st.name} className="poke-stat-row">
                        <span className="poke-stat-name">{st.name}</span>
                        <span className="poke-stat-val">{st.val}</span>
                        <div className="poke-stat-bar-bg">
                          <div 
                            className="poke-stat-bar-fill" 
                            style={{ 
                              width: `${Math.min((st.val / 255) * 100, 100)}%`, 
                              backgroundColor: st.color 
                            }} 
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ===================================================================
                    EVOLUTION CHAIN SECTION
                    =================================================================== */}
                {evolutionChain.length > 0 && (
                  <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 1rem', color: 'var(--text-main)' }}>Evolution Chain</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center' }}>
                      {evolutionChain.map((evo, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div 
                            style={{ textAlign: 'center', cursor: 'pointer' }}
                            onClick={() => setSelectedId(evo.fromSpeciesId)}
                          >
                            <img src={evo.fromArtwork} alt={evo.fromPokemonName} style={{ width: '70px', height: '70px', objectFit: 'contain' }} />
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>{evo.fromPokemonName}</div>
                          </div>

                          <div style={{ textAlign: 'center', padding: '0 0.5rem' }}>
                            <div style={{ color: 'var(--accent-primary)', fontWeight: 800, fontSize: '1.2rem' }}>&rarr;</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {evo.minLevel ? `Level ${evo.minLevel}` : evo.itemName ? `Use ${evo.itemName}` : evo.trigger}
                            </div>
                          </div>

                          <div 
                            style={{ textAlign: 'center', cursor: 'pointer' }}
                            onClick={() => setSelectedId(evo.toSpeciesId)}
                          >
                            <img src={evo.toArtwork} alt={evo.toPokemonName} style={{ width: '70px', height: '70px', objectFit: 'contain' }} />
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>{evo.toPokemonName}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ===================================================================
                    SECTION 6: LEARNABLE MOVES SYSTEM
                    Associated with selected Game Version group, learning methods, levels & filters
                    =================================================================== */}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                      <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>Learnable Moves</h3>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                        Shows moves this Pokémon can legally learn in the selected game version.
                      </p>
                    </div>

                    {/* Game Version Selector */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>Game Version:</span>
                      <select 
                        value={selectedVersionGroup} 
                        onChange={e => setSelectedVersionGroup(e.target.value)}
                        style={{ padding: '0.4rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', backgroundColor: 'var(--well-bg)', color: 'var(--text-main)', fontSize: '0.85rem', outline: 'none' }}
                      >
                        {availableVersionGroups.length > 0 ? (
                          availableVersionGroups.map(vg => (
                            <option key={vg} value={vg}>{vg}</option>
                          ))
                        ) : (
                          <>
                            <option value="scarlet-violet">Scarlet / Violet</option>
                            <option value="sword-shield">Sword / Shield</option>
                            <option value="sun-moon">Sun / Moon</option>
                            <option value="x-y">X / Y</option>
                            <option value="red-blue">Red / Blue</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Moves Filter Controls */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', backgroundColor: 'var(--well-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '1rem' }}>
                    <input 
                      type="text" 
                      placeholder="Search move..." 
                      value={moveSearch}
                      onChange={e => setMoveSearch(e.target.value)}
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '4px', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', color: 'var(--text-main)', fontSize: '0.82rem', minWidth: '150px' }}
                    />

                    <select 
                      value={moveTypeFilter} 
                      onChange={e => setMoveTypeFilter(e.target.value)}
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '4px', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                    >
                      <option value="All">All Move Types</option>
                      {typesList.filter(t => t !== 'All').map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>

                    <select 
                      value={moveCatFilter} 
                      onChange={e => setMoveCatFilter(e.target.value)}
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '4px', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                    >
                      <option value="All">All Categories</option>
                      <option value="physical">Physical</option>
                      <option value="special">Special</option>
                      <option value="status">Status</option>
                    </select>

                    <select 
                      value={moveMethodFilter} 
                      onChange={e => setMoveMethodFilter(e.target.value)}
                      style={{ padding: '0.35rem 0.65rem', borderRadius: '4px', border: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                    >
                      <option value="All">All Learn Methods</option>
                      <option value="level-up">Level Up</option>
                      <option value="machine">TM / HM</option>
                      <option value="egg">Egg Move</option>
                      <option value="tutor">Tutor</option>
                    </select>

                    <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {moves.length} moves found
                    </span>
                  </div>

                  {/* Moves Table */}
                  <div className="poke-move-table-wrap">
                    {movesLoading && (
                      <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>Loading moveset for {selectedVersionGroup}...</div>
                    )}
                    {movesError && !movesLoading && (
                      <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--weakness-text)' }}>
                        {movesError}
                        <button type="button" className="poke-btn poke-btn-secondary poke-btn-sm" style={{ marginLeft: '0.5rem' }} onClick={() => selectedId && loadMoves(selectedId)}>Retry</button>
                      </div>
                    )}
                    {!movesLoading && !movesError && moves.length === 0 && (
                      <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)' }}>No moves match the selected filter.</div>
                    )}
                    {!movesLoading && !movesError && moves.length > 0 && (
                      <table className="poke-move-table">
                        <thead>
                          <tr>
                            <th>Level / Method</th>
                            <th>Move Name</th>
                            <th>Type</th>
                            <th>Category</th>
                            <th>Power</th>
                            <th>Accuracy</th>
                            <th>PP</th>
                            <th>Effect</th>
                          </tr>
                        </thead>
                        <tbody>
                          {moves.map((m, idx) => (
                            <tr key={idx}>
                              <td>
                                <strong style={{ color: 'var(--accent-primary)' }}>
                                  {m.learningMethod === 'level-up' ? `Lv. ${m.requiredLevel}` : m.learningMethod}
                                </strong>
                              </td>
                              <td style={{ fontWeight: 700 }}>{m.moveName}</td>
                              <td><span className={`poke-type-badge badge-${m.type.toLowerCase()}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>{m.type}</span></td>
                              <td style={{ textTransform: 'capitalize' }}>{m.category}</td>
                              <td>{m.power ? m.power : '—'}</td>
                              <td>{m.accuracy ? `${m.accuracy}%` : '—'}</td>
                              <td>{m.pp || '—'}</td>
                              <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{m.effect || 'Standard damage or effect.'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          SHOPPING CART DRAWER (BACKEND SQLITE CART)
          =================================================================== */}
      <Suspense fallback={null}>
        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          isAuthenticated={Boolean(currentUser)}
          cart={cart}
          loading={cartLoading}
          mutating={cartMutating}
          error={cartError}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={handleClearCart}
          onProceedToCheckout={() => setActiveTab('checkout')}
          onOpenSignIn={() => setAuthModalOpen(true)}
        />
      </Suspense>

      {cartToastError && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            backgroundColor: '#B91C1C',
            color: '#FFFFFF',
            padding: '0.85rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-modal)',
            zIndex: 3100,
            fontSize: '0.88rem',
            fontWeight: 700
          }}
        >
          ⚠️ {cartToastError}
        </div>
      )}

      {/* ===================================================================
          USER AUTHENTICATION & PROFILE MODAL
          =================================================================== */}
      <Suspense fallback={null}>
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          currentUser={currentUser}
          onLoginSuccess={user => setCurrentUser(user)}
          onOpenProfile={() => setActiveTab('profile')}
          onLogoutSuccess={() => {
            setCurrentUser(null);
            setCart(null);
            if (activeTab === 'manage-products' || activeTab === 'admin-orders' || activeTab === 'profile' || activeTab === 'checkout' || activeTab === 'my-orders') {
              setActiveTab('products');
            }
          }}
        />
      </Suspense>
    </div>
  );
}
