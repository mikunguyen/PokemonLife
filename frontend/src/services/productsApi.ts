import type { Product, ProductCategory, CartItem, ProductFilterState, ProductFormData } from '../types/product';

const API_BASE = '/api';
const CART_STORAGE_KEY = 'pokemonlife_cart_v1';
const PRODUCTS_FALLBACK_KEY = 'pokemonlife_products_v1';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    try {
      const json = await res.json();
      if (json && json.message) {
        errorDetail = json.message;
      }
    } catch {}
    throw new Error(errorDetail);
  }
  return res.json() as Promise<T>;
}

// Fallback helper in case backend is unreachable during offline development
function getFallbackProducts(): Product[] {
  try {
    const raw = localStorage.getItem(PRODUCTS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [];
}

function saveFallbackProducts(products: Product[]): void {
  try {
    localStorage.setItem(PRODUCTS_FALLBACK_KEY, JSON.stringify(products));
  } catch {}
}

export const productsApi = {
  /**
   * Lấy danh sách sản phẩm từ backend API (hỗ trợ lọc category, search, stock, sort).
   */
  async getProducts(filters?: Partial<ProductFilterState>): Promise<Product[]> {
    const q = new URLSearchParams();
    if (filters?.category && filters.category !== 'All') {
      q.set('category', filters.category);
    }
    if (filters?.search && filters.search.trim()) {
      q.set('search', filters.search.trim());
    }
    if (filters?.inStockOnly) {
      q.set('inStockOnly', 'true');
    }
    if (filters?.sortBy) {
      q.set('sortBy', filters.sortBy);
    }

    try {
      const res = await fetch(`${API_BASE}/products?${q.toString()}`);
      const data = await handleResponse<Product[]>(res);
      // Cache latest fetched products for offline fallback
      saveFallbackProducts(data);
      return data;
    } catch (err) {
      console.warn('Backend API /api/products unreachable, falling back to local cache:', err);
      let items = getFallbackProducts();

      if (filters?.category && filters.category !== 'All') {
        items = items.filter(p => p.category.toLowerCase() === filters.category!.toLowerCase());
      }
      if (filters?.search && filters.search.trim()) {
        const s = filters.search.trim().toLowerCase();
        items = items.filter(p =>
          p.title.toLowerCase().includes(s) ||
          p.category.toLowerCase().includes(s) ||
          p.description.toLowerCase().includes(s)
        );
      }
      if (filters?.inStockOnly) {
        items = items.filter(p => p.inStock);
      }
      return items;
    }
  },

  /**
   * Lấy chi tiết một sản phẩm theo ID.
   */
  async getProductById(id: number): Promise<Product | null> {
    try {
      const res = await fetch(`${API_BASE}/products/${id}`);
      return await handleResponse<Product>(res);
    } catch (err) {
      console.warn(`Failed to fetch /api/products/${id}, using local cache:`, err);
      const items = getFallbackProducts();
      return items.find(p => p.id === id) || null;
    }
  },

  /**
   * Thêm mới sản phẩm vào backend SQLite.
   */
  async addProduct(formData: ProductFormData): Promise<Product> {
    const payload = {
      title: formData.title.trim(),
      category: formData.category,
      productType: formData.productType || 'Original',
      price: Number(formData.price),
      originalPrice: formData.originalPrice ? Number(formData.originalPrice) : null,
      inStock: Boolean(formData.inStock),
      stockCount: formData.stockCount !== undefined ? Number(formData.stockCount) : 15,
      badge: formData.badge ? formData.badge : null,
      image: formData.image.trim(),
      description: formData.description.trim(),
      material: formData.material?.trim() || null,
      dimensions: formData.dimensions?.trim() || null,
      availableSizes: formData.availableSizes?.trim() || null,
      availableModels: formData.availableModels?.trim() || null,
      featuredPokemon: formData.featuredPokemon?.trim() || null,
      pokemonDexNumber: formData.pokemonDexNumber?.trim() || null
    };

    try {
      const res = await fetch(`${API_BASE}/products`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const created = await handleResponse<Product>(res);
      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
      return created;
    } catch (err: any) {
      console.error('Failed to add product to backend:', err);
      throw err;
    }
  },

  /**
   * Chỉnh sửa sản phẩm theo ID.
   */
  async updateProduct(id: number, formData: ProductFormData): Promise<Product> {
    const payload = {
      title: formData.title.trim(),
      category: formData.category,
      productType: formData.productType,
      price: Number(formData.price),
      originalPrice: formData.originalPrice ? Number(formData.originalPrice) : null,
      inStock: Boolean(formData.inStock),
      stockCount: formData.stockCount !== undefined ? Number(formData.stockCount) : undefined,
      badge: formData.badge ? formData.badge : null,
      image: formData.image.trim(),
      description: formData.description.trim(),
      material: formData.material !== undefined ? formData.material.trim() : undefined,
      dimensions: formData.dimensions !== undefined ? formData.dimensions.trim() : undefined,
      availableSizes: formData.availableSizes?.trim() || null,
      availableModels: formData.availableModels?.trim() || null,
      featuredPokemon: formData.featuredPokemon?.trim() || null,
      pokemonDexNumber: formData.pokemonDexNumber?.trim() || null
    };

    try {
      const res = await fetch(`${API_BASE}/products/${id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const updated = await handleResponse<Product>(res);

      // Cập nhật lại giỏ hàng nếu sản phẩm trong giỏ hàng có thay đổi
      try {
        const cart = productsApi.loadCart();
        let changed = false;
        const newCart = cart.map(item => {
          if (item.product.id === id) {
            changed = true;
            return { ...item, product: updated };
          }
          return item;
        });
        if (changed) {
          productsApi.saveCart(newCart);
          window.dispatchEvent(new CustomEvent('pokemonlife_cart_changed'));
        }
      } catch {}

      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
      return updated;
    } catch (err: any) {
      console.error(`Failed to update product #${id} on backend:`, err);
      throw err;
    }
  },

  /**
   * Xóa sản phẩm theo ID.
   */
  async deleteProduct(id: number): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/products/${id}`, {
        method: 'DELETE',
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'include'
      });
      await handleResponse<{ message: string; id: number }>(res);

      // Xóa khỏi giỏ hàng nếu đang có trong giỏ
      try {
        const cart = productsApi.loadCart();
        const updatedCart = cart.filter(item => item.product.id !== id);
        if (updatedCart.length !== cart.length) {
          productsApi.saveCart(updatedCart);
          window.dispatchEvent(new CustomEvent('pokemonlife_cart_changed'));
        }
      } catch {}

      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
      return true;
    } catch (err: any) {
      console.error(`Failed to delete product #${id} on backend:`, err);
      throw err;
    }
  },

  /**
   * Khôi phục danh mục về 12 sản phẩm gốc.
   */
  async resetToDefaults(): Promise<Product[]> {
    try {
      const res = await fetch(`${API_BASE}/products/reset`, {
        method: 'POST',
        headers: {
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'include'
      });
      await handleResponse<{ message: string; count: number }>(res);
      window.dispatchEvent(new CustomEvent('pokemonlife_products_changed'));
      return await this.getProducts();
    } catch (err: any) {
      console.error('Failed to reset products via backend API:', err);
      throw err;
    }
  },

  /**
   * Danh sách category hỗ trợ.
   */
  getMerchandiseCategories(): ProductCategory[] {
    return [
      'Apparel',
      'Phone Cases',
      'Figures & Statues',
      'Keychains & Charms',
      'Accessories',
      'Stickers & Prints'
    ];
  },

  getTradingCardCategories(): ProductCategory[] {
    return [
      'Trading Cards',
      'Booster Packs',
      'Booster Boxes',
      'Card Sleeves',
      'Top Loaders',
      'Magnetic Card Holders',
      'Card Binders and Albums',
      'Card Storage Boxes',
      'Deck Boxes',
      'Card Display Stands',
      'Acrylic Display Frames',
      'Trading Card Playmats',
      'Card Collecting Accessories',
      'Custom Printed Cards'
    ];
  },

  getCategories(): ProductCategory[] {
    return [
      'All',
      ...this.getMerchandiseCategories(),
      ...this.getTradingCardCategories()
    ];
  },

  /**
   * Quản lý giỏ hàng cục bộ (localStorage).
   */
  loadCart(): CartItem[] {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as CartItem[];
    } catch {
      return [];
    }
  },

  saveCart(cart: CartItem[]): void {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }
};
