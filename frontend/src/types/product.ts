// TypeScript interfaces for PokémonLife Products Module

export type ProductCategory = 
  | 'All'
  | 'Apparel'
  | 'Phone Cases'
  | 'Figures & Statues'
  | 'Keychains & Charms'
  | 'Accessories'
  | 'Stickers & Prints'
  | 'Trading Cards'
  | 'Booster Packs'
  | 'Booster Boxes'
  | 'Card Sleeves'
  | 'Top Loaders'
  | 'Magnetic Card Holders'
  | 'Card Binders and Albums'
  | 'Card Storage Boxes'
  | 'Deck Boxes'
  | 'Card Display Stands'
  | 'Acrylic Display Frames'
  | 'Trading Card Playmats'
  | 'Card Collecting Accessories'
  | 'Custom Printed Cards';

export interface ProductSellerSummary {
  id: number;
  shopName: string;
  slug: string;
  verificationBadge: boolean;
  status: string;
}

export interface Product {
  id: number;
  title: string;
  slug: string;
  category: Exclude<ProductCategory, 'All'> | string;
  productType: 'Original' | 'Limited Edition' | 'Artisan' | 'Collab';
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  stockCount?: number;
  stockQuantity?: number;
  badge?: 'Best Seller' | 'New' | 'Limited' | 'Sale' | 'Popular';
  isCustom?: boolean;
  image: string;
  gallery?: string[];
  description: string;
  specs?: {
    material?: string;
    dimensions?: string;
    weight?: string;
    origin?: string;
    sizes?: string[];
  };
  featuredPokemon?: string;
  pokemonDexNumber?: string;
  brand?: string;
  productCondition?: string;
  isTradingCard?: boolean;
  sellerId?: number | null;
  productSource?: 'Official' | 'Marketplace' | string;
  approvalStatus?: string;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  seller?: ProductSellerSummary | null;
}

export type ProductSourceFilter = 'All' | 'Official' | 'Marketplace';

export type ProductSectionFilter = 'All' | 'TradingCards' | 'Merchandise';

export interface CartItem {
  id: number;
  product: Product;
  selectedSize?: string;
  qty: number;
}

export interface ProductFilterState {
  category: ProductCategory;
  search: string;
  sortBy: 'featured' | 'price-low' | 'price-high' | 'rating' | 'newest';
  inStockOnly: boolean;
  source?: ProductSourceFilter;
  section?: ProductSectionFilter;
  brand?: string;
  condition?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface ProductFormData {
  title: string;
  category: Exclude<ProductCategory, 'All'>;
  productType: 'Original' | 'Limited Edition' | 'Artisan' | 'Collab';
  price: number;
  originalPrice?: number;
  inStock: boolean;
  stockCount?: number;
  badge?: 'Best Seller' | 'New' | 'Limited' | 'Sale' | 'Popular' | '';
  image: string;
  description: string;
  material?: string;
  dimensions?: string;
  availableSizes?: string; // Comma-separated for form input
  availableModels?: string; // Comma-separated for form input
  featuredPokemon?: string;
  pokemonDexNumber?: string;
}
