import React, { createContext, useContext, useState, useCallback } from 'react';

export type AppLanguage = 'en' | 'vi';

const LANG_STORAGE_KEY = 'pokemonlife_lang_v1';

const DICTIONARY = {
  // Navigation
  'nav.data': { en: '1. Pokémon Data', vi: '1. Dữ liệu Pokémon' },
  'nav.build': { en: '2. Pokémon Build', vi: '2. Pokémon Build' },
  'nav.products': { en: '3. Pokémon Products', vi: '3. Cửa hàng Pokémon' },
  'nav.cart': { en: 'Cart', vi: 'Giỏ hàng' },
  'nav.myOrders': { en: 'My Orders', vi: 'Đơn hàng' },
  'nav.sellerCenter': { en: 'Seller Center', vi: 'Kênh Seller' },
  'nav.becomeSeller': { en: 'Become a Seller', vi: 'Đăng ký bán' },
  'nav.signIn': { en: 'Sign In', vi: 'Đăng nhập' },

  // Storefront & Filters
  'store.badge': { en: 'Official Store • Marketplace • Trading Cards Studio', vi: 'Cửa hàng chính hãng • Marketplace • Trading Cards Studio' },
  'store.title': { en: '3. Pokémon Products, Trading Cards & Marketplace', vi: '3. Sản phẩm Pokémon, Thẻ bài & Marketplace' },
  'store.subtitle': {
    en: 'Browse Official merchandise, Trading Cards, sealed boosters, archival protection gear, or design your own original card.',
    vi: 'Khám phá sản phẩm chính hãng PokémonLife, Thẻ bài TCG, Booster Pack/Box, phụ kiện bảo vệ thẻ và tự thiết kế thẻ bài.'
  },
  'store.customCreator': { en: '✨ Custom Card Creator', vi: '✨ Thiết kế Thẻ bài' },
  'store.all': { en: 'All', vi: 'Tất cả' },
  'store.official': { en: 'Official', vi: 'Chính hãng' },
  'store.marketplace': { en: 'Marketplace', vi: 'Marketplace' },
  'store.saved': { en: '♥ Saved', vi: '♥ Đã lưu' },
  'store.allSections': { en: 'All Store Sections', vi: 'Tất cả phân khu' },
  'store.tcgSection': { en: '🃏 Dedicated Trading Card Store', vi: '🃏 Khu Thẻ bài & Phụ kiện TCG' },
  'store.merchSection': { en: '👕 Apparel & Merchandise', vi: '👕 Trang phục & Phụ kiện' },
  'store.trustFreeShip': { en: '🚚 Free Shipping ≥ $50 per Seller', vi: '🚚 Miễn phí ship đơn ≥ $50 mỗi shop' },
  'store.trustAuth': { en: '✅ Verified Authenticity & Quality', vi: '✅ Cam kết chính hãng & kiểm định' },
  'store.trustCod': { en: '💵 Cash on Delivery (COD) Available', vi: '💵 Thanh toán khi nhận hàng (COD)' },
  'store.trustProtected': { en: '🛡️ Protected Marketplace Orders', vi: '🛡️ Bảo vệ quyền lợi người mua' },
  'store.searchPlaceholder': {
    en: 'Search trading cards, booster boxes, sleeves, hoodies...',
    vi: 'Tìm thẻ bài, booster box, sleeve, áo hoodie...'
  },
  'store.sort': { en: 'Sort', vi: 'Sắp xếp' },
  'store.inStockOnly': { en: 'In Stock Only', vi: 'Chỉ còn hàng' },
  'store.showing': { en: 'Showing', vi: 'Hiển thị' },
  'store.productsWord': { en: 'products', vi: 'sản phẩm' },
  'store.category': { en: 'Category', vi: 'Danh mục' },
  'store.inStockReady': { en: 'In Stock • Ready to ship', vi: 'Còn hàng • Giao ngay' },
  'store.outOfStock': { en: 'Out of Stock', vi: 'Hết hàng' },
  'store.onlyLeft': { en: 'left', vi: 'còn lại' },
  'store.add': { en: 'Add', vi: 'Thêm' },
  'store.options': { en: 'Options', vi: 'Chọn mẫu' },
  'store.customize': { en: '✨ Customize', vi: '✨ Thiết kế' },
  'store.addToCart': { en: 'Add to Cart', vi: 'Thêm vào giỏ hàng' },
  'store.added': { en: '✓ Added to Cart!', vi: '✓ Đã thêm vào giỏ!' },

  // Cart Drawer
  'cart.title': { en: 'Shopping Cart', vi: 'Giỏ hàng' },
  'cart.clearAll': { en: 'Clear All', vi: 'Xóa tất cả' },
  'cart.emptyTitle': { en: 'Your cart is empty', vi: 'Giỏ hàng đang trống' },
  'cart.emptyDesc': {
    en: 'Explore Pokémon apparel, trading cards, protective gear, and custom prints!',
    vi: 'Hãy khám phá áo hoodie, thẻ bài TCG, phụ kiện và sản phẩm PokémonLife!'
  },
  'cart.continueShopping': { en: 'Continue Shopping', vi: 'Tiếp tục mua sắm' },
  'cart.freeShipUnlocked': { en: '🎉 Free shipping unlocked!', vi: '🎉 Đã mở khóa miễn phí vận chuyển!' },
  'cart.ship': { en: 'Shipping', vi: 'Phí ship' },
  'cart.free': { en: 'FREE', vi: 'MIỄN PHÍ' },
  'cart.subtotal': { en: 'Subtotal', vi: 'Tạm tính' },
  'cart.shippingFee': { en: 'Shipping Fee', vi: 'Phí vận chuyển' },
  'cart.total': { en: 'Total', vi: 'Tổng cộng' },
  'cart.checkout': { en: 'Proceed to Checkout →', vi: 'Tiến hành Đặt hàng →' },
  'cart.fixStock': { en: 'Resolve out-of-stock items', vi: 'Xử lý sản phẩm hết hàng' },
  'cart.loginPrompt': {
    en: 'Sign in to sync your shopping cart and track orders.',
    vi: 'Đăng nhập tài khoản PokémonLife để lưu giỏ hàng và đặt hàng.'
  },
  'cart.loginBtn': { en: 'Sign In / Register', vi: 'Đăng nhập / Đăng ký' },

  // Checkout & Vouchers
  'checkout.title': { en: '🧾 Checkout & Order Confirmation', vi: '🧾 Xác nhận & Đặt hàng (Checkout)' },
  'checkout.subtitle': {
    en: 'Prices, discounts, stock, and per-seller shipping fees are verified securely on the server.',
    vi: 'Giá bán, mã giảm giá, tồn kho và phí vận chuyển được máy chủ xác minh trực tiếp khi tạo đơn.'
  },
  'checkout.savedAddresses': { en: '📍 Saved Address Book', vi: '📍 Sổ địa chỉ đã lưu' },
  'checkout.saveAddressOption': { en: 'Save this shipping address to my address book', vi: 'Lưu địa chỉ này vào Sổ địa chỉ của tôi' },
  'checkout.recipient': { en: 'Recipient Full Name *', vi: 'Họ và tên người nhận *' },
  'checkout.phone': { en: 'Phone Number *', vi: 'Số điện thoại *' },
  'checkout.address': { en: 'Shipping Address *', vi: 'Địa chỉ giao hàng chi tiết *' },
  'checkout.note': { en: 'Order Note (optional)', vi: 'Ghi chú đơn hàng (không bắt buộc)' },
  'checkout.voucherSection': { en: '🎟️ Promo Voucher / Discount Code', vi: '🎟️ Mã giảm giá / Voucher' },
  'checkout.voucherPlaceholder': { en: 'Enter voucher code (e.g. POKEMON10)', vi: 'Nhập mã giảm giá (VD: POKEMON10)' },
  'checkout.applyVoucher': { en: 'Apply', vi: 'Áp dụng' },
  'checkout.removeVoucher': { en: 'Remove', vi: 'Gỡ mã' },
  'checkout.discount': { en: 'Voucher Discount', vi: 'Giảm giá Voucher' },
  'checkout.placeOrder': { en: 'Place Order', vi: 'Đặt hàng' },
  'checkout.placeOrderCod': { en: 'Place COD Order', vi: 'Đặt hàng COD' },
  'checkout.placeOrderOnline': { en: 'Place Order & Pay (Sandbox)', vi: 'Đặt hàng & Thanh toán (Sandbox)' },
  'checkout.paymentMethod': { en: '💳 Payment Method', vi: '💳 Phương thức thanh toán' },
  'checkout.placingOrder': { en: 'Processing Order...', vi: 'Đang xử lý đơn hàng...' },
  'checkout.orderSummary': { en: '🛍️ Order Summary', vi: '🛍️ Tóm tắt đơn hàng' },
  'checkout.backToStore': { en: '← Back to Store', vi: '← Quay lại cửa hàng' },

  // Orders & Buy Again
  'orders.title': { en: '📦 My Orders', vi: '📦 Đơn hàng của tôi (My Orders)' },
  'orders.subtitle': {
    en: 'Track your packages, cancel pending shipments, leave verified reviews, or buy again in one click.',
    vi: 'Theo dõi lịch sử đặt hàng, đánh giá sản phẩm hoặc đặt mua lại nhanh chóng.'
  },
  'orders.all': { en: 'All', vi: 'Tất cả' },
  'orders.totalCount': { en: 'Total', vi: 'Tổng' },
  'orders.viewDetails': { en: 'View Details 🔍', vi: 'Xem chi tiết 🔍' },
  'orders.buyAgain': { en: '🔁 Buy Again', vi: '🔁 Mua lại' },
  'orders.payNow': { en: '💳 Pay Now (Sandbox)', vi: '💳 Thanh toán ngay (Sandbox)' },
  'orders.continueShopping': { en: '← Continue Shopping', vi: '← Tiếp tục mua sắm' }
} as const;

export type I18nKey = keyof typeof DICTIONARY;

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: I18nKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key: I18nKey) => DICTIONARY[key].en
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'vi' || saved === 'en') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'en';
  });

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const t = useCallback((key: I18nKey): string => {
    const entry = DICTIONARY[key];
    return entry ? entry[lang] : key;
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
