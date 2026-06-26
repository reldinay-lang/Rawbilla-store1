import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from 'react';
import { Category, MenuItem, OptionItem, DietaryFilter, DEFAULT_CATEGORIES, DEFAULT_MENU_ITEMS, DEFAULT_DIETARY_FILTERS } from '../data/menuData';
import { calcUnitPrice } from '../utils/price';
import { incrementOrderCount } from '../utils/social';
import { getSupabaseClient, initSupabase } from '../utils/supabaseClient';

/* ───── Cart Item ───── */
export interface CartItem {
  id: string;
  menuItem: MenuItem;
  selectedOptions: OptionItem[];
  quantity: number;
  notes: string;
}

/* ───── Discount Tier ───── */
export interface DiscountTier {
  id: string;
  minItems: number;
  minValue?: number;        // minimum order value (SAR) — alternative to minItems
  discountType?: 'items' | 'value';  // default = 'items'
  discountPercent: number;
  label: string;
  visible: boolean;
}

const DEFAULT_DISCOUNT_TIERS: DiscountTier[] = [
  { id: 'tier-1', minItems: 5,  discountPercent: 5,  label: 'برونزي',  visible: true },
  { id: 'tier-2', minItems: 10, discountPercent: 10, label: 'فضي',    visible: true },
  { id: 'tier-3', minItems: 15, discountPercent: 15, label: 'ذهبي',   visible: true },
  { id: 'tier-4', minItems: 20, discountPercent: 20, label: 'بلاتيني', visible: true },
];

/* ───── Featured Section Config ───── */
export interface FeaturedConfig {
  title: string;
  subtitle: string;
  enabled: boolean;
  itemIds: string[];       // ordered list of featured item IDs
  style: 'scroll' | 'grid';
}

const DEFAULT_FEATURED: FeaturedConfig = {
  title: 'الأطباق المميزة',
  subtitle: 'اكتشف أشهى اختياراتنا المختارة بعناية',
  enabled: true,
  itemIds: [],  // empty = use item.featured flag as fallback
  style: 'scroll',
};

/* ───── Customizable Texts ───── */
export interface CustomTexts {
  menuTitle: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  categoriesLabel: string;
  footerTagline: string;
  productPopularText: string;
  featuredCountLabel: string;
  cartEmptyText: string;
  cartEmptyHint: string;
  discountHint: string;
  notePlaceholder: string;
  footerCopyright: string;
  footerBadge1: string;
  footerBadge2: string;
  footerBadge3: string;
  footerContactBtn: string;
  footerBrandName: string;
  contactTitle: string;      // عنوان قائمة التواصل
  contactWhatsApp: string;   // نص واتساب
  contactWhatsAppHint: string;
  contactCall: string;       // نص اتصال
  contactCallHint: string;
  cartTitle: string;
  cartSubtotal: string;
  cartTax: string;
  cartTotal: string;
  cartCheckoutBtn: string;
  cartNoteBtn: string;
  cartSendBtn: string;
  cartBackBtn: string;
  cartOrderInfo: string;
  discountValueHint: string;  // "اطلب بقيمة {val} ر.س واحصل على خصم {pct}%"
  discountNextLabel: string;  // "القادم"
  discountReachedMsg: string; // "مبروك! وصلت لأعلى مستوى"
  discountSavedMsg: string;   // "وفّرت"

  // New Customizable Texts
  pickupLabel?: string;
  deliveryLabel?: string;
  freeLabel?: string;
  previousCustomerLabel?: string;
  reorderBtnLabel?: string;
  deliveryFeeLabel?: string;
  freeDeliveryTitle?: string;
  freeDeliveryActive?: string;
  freeDeliveryRemaining?: string;
  freeDeliverySuccess?: string;
  freeDeliveryMotivation?: string;
  editBtnLabel?: string;
  cancelBtnLabel?: string;
  addBtnLabel?: string;
  outOfStockLabel?: string;
  featuredLabel?: string;
  detailsLabel?: string;
  shareLabel?: string;
  customizationLabel?: string;
  customizationBasePrice?: string;
  customizationRequired?: string;
  customizationOptionalMax?: string;
  customizationOptional?: string;
  discountValueTitle?: string;
  discountItemsTitle?: string;
  discountLabel?: string;
  levelLabel?: string;
  addForDiscountValue?: string;
  addForDiscountItems?: string;
  orderValueCounterLabel?: string;
  orderItemsCounterLabel?: string;
  nutritionalInfoTitle?: string;
  imageGalleryTitle?: string;
  noImagesLabel?: string;
  imageLabelMain?: string;
  imageLabelPack?: string;
  imageLabelInside?: string;
  imageLabelExtra?: string;
  addedMsg?: string;
  addToCartLabel?: string;
  saveBtnLabel?: string;
}

const DEFAULT_TEXTS: CustomTexts = {
  menuTitle: 'قائمة الطعام',
  heroTitle: 'اكتشف أطباقنا المميزة',
  heroSubtitle: 'اختر من تشكيلتنا الفاخرة، خصّص طلبك، وأرسله مباشرة عبر واتساب',
  searchPlaceholder: 'ابحث عن أطباق أو تصنيفات...',
  categoriesLabel: 'التصنيفات',
  footerTagline: 'صُنع من شغف لعشّاق الحلويات والشوكولا',
  productPopularText: 'من أكثر الأطباق طلباً هذا الأسبوع',
  featuredCountLabel: 'طبق',
  cartEmptyText: 'السلة فارغة',
  cartEmptyHint: 'اكتشف قائمتنا وأضف أطباقك المفضلة',
  discountHint: 'أضف {qty} قطع للحصول على خصم {pct}%',
  notePlaceholder: 'مثال: حار جداً، بدون بصل...',
  footerCopyright: 'جميع الحقوق محفوظة',
  footerBadge1: 'طلب آمن',
  footerBadge2: 'توصيل سريع',
  footerBadge3: 'ضمان الجودة',
  footerContactBtn: 'تواصل معنا',
  footerBrandName: 'PerfectChef',
  contactTitle: 'اختر طريقة التواصل',
  contactWhatsApp: 'واتساب',
  contactWhatsAppHint: 'إرسال رسالة فورية',
  contactCall: 'اتصال مباشر',
  contactCallHint: 'اتصل الآن',
  cartTitle: 'سلة الطلب',
  cartSubtotal: 'المجموع',
  cartTax: 'الضريبة (15%)',
  cartTotal: 'الإجمالي',
  cartCheckoutBtn: 'إتمام الطلب عبر واتساب',
  cartNoteBtn: 'ملاحظة',
  cartSendBtn: 'إرسال الطلب عبر واتساب',
  cartBackBtn: 'رجوع',
  cartOrderInfo: 'معلومات الطلب',
  discountValueHint: 'اطلب بقيمة {val} ر.س واحصل على خصم {pct}%',
  discountNextLabel: 'القادم',
  discountReachedMsg: 'مبروك! وصلت لأعلى مستوى',
  discountSavedMsg: 'وفّرت',

  // Defaults for new texts
  pickupLabel: '🎒 استلام',
  deliveryLabel: '🚚 توصيل',
  freeLabel: 'مجاني!',
  previousCustomerLabel: 'عميل سابق — {qty} طلب',
  reorderBtnLabel: 'إعادة آخر طلب',
  deliveryFeeLabel: 'التوصيل',
  freeDeliveryTitle: 'التوصيل المجاني',
  freeDeliveryActive: '🎉 مُفعّل!',
  freeDeliveryRemaining: 'باقي {val} ر.س',
  freeDeliverySuccess: '✅ مبروك! التوصيل مجاناً!',
  freeDeliveryMotivation: 'أضف {val} ر.س للتوصيل المجاني 🚚',
  editBtnLabel: 'تعديل',
  cancelBtnLabel: 'إلغاء',
  addBtnLabel: 'أضف',
  outOfStockLabel: 'نفذ المخزون',
  featuredLabel: 'مميز',
  detailsLabel: 'التفاصيل',
  shareLabel: 'شارك',
  customizationLabel: 'تخصيص',
  customizationBasePrice: 'السعر الأساسي: {val} ر.س',
  customizationRequired: 'مطلوب (اختر 1)',
  customizationOptionalMax: 'اختياري (حتى {val})',
  customizationOptional: 'اختياري',
  discountValueTitle: 'خصم حسب قيمة الطلب',
  discountItemsTitle: 'خصم حسب عدد القطع',
  discountLabel: 'خصم',
  levelLabel: 'المستوى:',
  addForDiscountValue: 'أطلب بقيمة {val} ر.س واحصل على خصم {pct}%',
  addForDiscountItems: 'أضف {qty} قطع للحصول على خصم {pct}%',
  orderValueCounterLabel: 'قيمة الطلب:',
  orderItemsCounterLabel: 'عدد القطع:',
  nutritionalInfoTitle: 'المعلومات الغذائية',
  imageGalleryTitle: 'معرض الصور',
  noImagesLabel: 'لا توجد صور حالياً',
  imageLabelMain: 'الصورة الرئيسية',
  imageLabelPack: 'صورة التغليف',
  imageLabelInside: 'صورة من الداخل',
  imageLabelExtra: 'صورة إضافية',
  addedMsg: 'تمت الإضافة ✓',
  addToCartLabel: 'أضف للسلة',
  saveBtnLabel: 'حفظ'
};

/* ───── Sales Rep Card ───── */
export interface SalesRepConfig {
  enabled: boolean;
  name: string;
  title: string;       // e.g. "مستشار المبيعات"
  phone: string;
  photoUrl: string;
}

/* ───── Store Settings ───── */
export interface StoreSettings {
  logoUrl: string;
  whatsappNumber: string;
  discountTiers: DiscountTier[];
  discountEnabled: boolean;
  dietaryFilters: DietaryFilter[];
  featured: FeaturedConfig;
  texts: CustomTexts;
  salesRep: SalesRepConfig;
  heroBgUrl: string;
  heroBgEnabled: boolean;
  contentBgUrl: string;
  contentBgEnabled: boolean;
  footerBgUrl: string;
  footerBgEnabled: boolean;
  footerLogoUrl: string;
  headerBrandImgUrl: string;
  brandText: string;
  brandTextColor: string;
  brandImgSize: number;
  brandFont: string;
  // Flash Deals
  flashDeals: { enabled: boolean; items: { itemId: string; oldPrice: number; newPrice: number; endsAt: string }[] };

  // Smart Recommendations
  recommendations: { enabled: boolean; title: string };

  // New Brand Colors and Delivery Settings
  primaryColor?: string;
  secondaryColor?: string;
  gradientStart?: string;
  gradientEnd?: string;
  textColor?: string;
  priceColor?: string;
  freeDeliveryMin?: number;
  deliveryFee?: number;
}

export { DEFAULT_TEXTS };

/* ───── Discount Calculation Result ───── */
export interface DiscountResult {
  totalItems: number;
  currentTier: DiscountTier | null;
  nextTier: DiscountTier | null;
  discountPercent: number;
  discountAmount: number;
  progressToNext: number;
  itemsToNextTier: number;
}

/* ───── Context Type ───── */
interface AppState {
  isAdmin: boolean;
  login: (code: string) => boolean;
  logout: () => void;

  categories: Category[];
  addCategory: (cat: Category) => void;
  updateCategory: (id: string, cat: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  menuItems: MenuItem[];
  addMenuItem: (item: MenuItem) => void;
  updateMenuItem: (id: string, item: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;

  cart: CartItem[];
  addToCart: (item: MenuItem, options: OptionItem[]) => void;
  updateCartQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  updateCartNotes: (id: string, notes: string) => void;
  clearCart: () => void;

  settings: StoreSettings;
  updateSettings: (s: Partial<StoreSettings>) => void;

  /** Batch replace all data at once */
  replaceCategories: (cats: Category[]) => void;
  replaceMenuItems: (items: MenuItem[]) => void;

  /** Resolved featured items in correct order */
  featuredItems: MenuItem[];

  discountResult: DiscountResult;
  sendWhatsAppOrder: (deliveryMethod: string, name: string, phone: string, address: string) => void;

  /* ── Supabase Integration State & Helpers ── */
  supabaseStatus: 'connected' | 'error' | 'not_configured' | 'tables_missing';
  isSyncing: boolean;
  pushLocalDataToSupabase: () => Promise<{ success: boolean; message: string }>;
  pullDataFromSupabase: () => Promise<{ success: boolean; message: string }>;
  reconnectSupabase: (url?: string, anonKey?: string) => Promise<boolean>;
  fullReplaceData: (cats: Category[], items: MenuItem[], newSettings?: StoreSettings) => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);
const ADMIN_CODE = 'MOD13';

const LS_KEY_CATS = 'pc_categories';
const LS_KEY_ITEMS = 'pc_menuItems';
const LS_KEY_SETTINGS = 'pc_settings_v3';

const mapDbToCategory = (row: any): Category => ({
  id: row.id,
  name: row.name,
  emoji: row.emoji || '',
  emojiType: row.emojiType || row.emojitype || 'emoji',
  displayMode: row.displayMode || row.displaymode || 'image-name',
  description: row.description || '',
  sortOrder: row.sortOrder ?? row.sortorder ?? 0
});

const mapDbToMenuItem = (row: any): MenuItem => ({
  id: row.id,
  name: row.name,
  nameEn: row.nameEn || row.nameen || '',
  category: row.category,
  price: parseFloat(row.price) || 0,
  description: row.description || '',
  dietary: Array.isArray(row.dietary) ? row.dietary : [],
  calories: row.calories || 0,
  images: Array.isArray(row.images) ? row.images : [],
  colorClass: row.colorClass || row.colorclass || '',
  optionGroups: Array.isArray(row.optionGroups) ? row.optionGroups : (Array.isArray(row.optiongroups) ? row.optiongroups : []),
  featured: !!row.featured,
  badge: row.badge || '',
  prepTime: row.prepTime || row.preptime || '',
  qualityLabel: row.qualityLabel || row.qualitylabel || '',
  showCalories: row.showCalories !== false && row.showcalories !== false,
  showPrepTime: row.showPrepTime !== false && row.showpreptime !== false,
  showQuality: row.showQuality !== false && row.showquality !== false,
  unit: row.unit || '',
  packaging: row.packaging || '',
  outOfStock: !!(row.outOfStock || row.outofstock),
  sku: row.sku || '',
  orderCount: row.orderCount ?? row.ordercount ?? 0,
  hidden: !!row.hidden
});

const mapMenuItemToDb = (m: Partial<MenuItem>) => {
  const dbItem: any = {};
  const validKeys = [
    'id', 'name', 'nameEn', 'category', 'price', 'description', 'dietary',
    'calories', 'images', 'colorClass', 'optionGroups', 'featured', 'badge',
    'prepTime', 'qualityLabel', 'showCalories', 'showPrepTime', 'showQuality',
    'unit', 'packaging', 'outOfStock', 'sku', 'orderCount', 'hidden'
  ];
  for (const key of validKeys) {
    if (m[key as keyof MenuItem] !== undefined) {
      dbItem[key] = m[key as keyof MenuItem];
    }
  }
  return dbItem;
};

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

function adjustColorBrightness(hex: string, percent: number): string {
  let hexClean = hex.replace("#", "");
  if (hexClean.length === 3) {
    hexClean = hexClean[0] + hexClean[0] + hexClean[1] + hexClean[1] + hexClean[2] + hexClean[2];
  }
  const num = parseInt(hexClean, 16);
  const amt = Math.round(2.55 * percent);
  let R = (num >> 16) + amt;
  let G = (num >> 8 & 0x00FF) + amt;
  let B = (num & 0x0000FF) + amt;
  
  R = Math.max(0, Math.min(255, R));
  G = Math.max(0, Math.min(255, G));
  B = Math.max(0, Math.min(255, B));
  
  return "#" + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch { /* ignore */ }
  return fallback;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [categories, setCategories] = useState<Category[]>(() => loadJSON(LS_KEY_CATS, DEFAULT_CATEGORIES));
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => loadJSON(LS_KEY_ITEMS, DEFAULT_MENU_ITEMS));
  const [settings, setSettings] = useState<StoreSettings>(() =>
    loadJSON(LS_KEY_SETTINGS, {
      logoUrl: '', whatsappNumber: '966531254475',
      discountTiers: DEFAULT_DISCOUNT_TIERS, discountEnabled: true,
      dietaryFilters: DEFAULT_DIETARY_FILTERS,
      featured: DEFAULT_FEATURED,
      texts: DEFAULT_TEXTS,
      salesRep: { enabled: false, name: '', title: '', phone: '', photoUrl: '' },
      heroBgUrl: '',
      heroBgEnabled: true,
      contentBgUrl: '',
      contentBgEnabled: true,
      footerBgUrl: '',
      footerBgEnabled: true,
      footerLogoUrl: '',
      headerBrandImgUrl: '',
      brandText: '',
      brandTextColor: '#5c3a1e',
      brandImgSize: 48,
      brandFont: '',
      flashDeals: { enabled: false, items: [] },

      recommendations: { enabled: true, title: 'قد يعجبك أيضاً' },
      
      // Default Brand Colors and Delivery Settings (matching Rawbilla logo)
      primaryColor: '#00c1b4',
      secondaryColor: '#be7a4b',
      gradientStart: '#00c1b4',
      gradientEnd: '#be7a4b',
      textColor: '#1e293b',
      priceColor: '#00c1b4',
      freeDeliveryMin: 200,
      deliveryFee: 15,
    })
  );
  const [cart, setCart] = useState<CartItem[]>([]);

  // Supabase states
  const [supabaseStatus, setSupabaseStatus] = useState<AppState['supabaseStatus']>('not_configured');
  const [isSyncing, setIsSyncing] = useState(false);

  // Sync state to localStorage on every React state change (as fallback backup)
  useEffect(() => { localStorage.setItem(LS_KEY_CATS, JSON.stringify(categories)); }, [categories]);
  useEffect(() => { localStorage.setItem(LS_KEY_ITEMS, JSON.stringify(menuItems)); }, [menuItems]);
  useEffect(() => { localStorage.setItem(LS_KEY_SETTINGS, JSON.stringify(settings)); }, [settings]);

  // Dynamic CSS variables injector & Font loader
  useEffect(() => {
    const root = document.documentElement;
    const primary = settings.primaryColor || '#00c1b4';
    const secondary = settings.secondaryColor || '#be7a4b';
    const gradStart = settings.gradientStart || primary;
    const gradEnd = settings.gradientEnd || secondary;
    const txtColor = settings.textColor || '#1e293b';
    const prColor = settings.priceColor || primary;

    const toRgbStr = (hex: string) => {
      const rgb = hexToRgb(hex);
      return rgb ? `${rgb.r}, ${rgb.g}, ${rgb.b}` : '0, 0, 0';
    };

    const adjust = (hex: string, pct: number) => adjustColorBrightness(hex, pct);

    root.style.setProperty('--primary-rgb', toRgbStr(primary));
    root.style.setProperty('--secondary-rgb', toRgbStr(secondary));
    root.style.setProperty('--gradient-start-rgb', toRgbStr(gradStart));
    root.style.setProperty('--gradient-end-rgb', toRgbStr(gradEnd));
    root.style.setProperty('--text-color', txtColor);
    root.style.setProperty('--price-color', prColor);
    root.style.setProperty('--price-color-rgb', toRgbStr(prColor));

    // Dynamic Tailwind Teal Overrides (mapped to primary)
    root.style.setProperty('--primary', primary);
    root.style.setProperty('--primary-hover', adjust(primary, -10));
    root.style.setProperty('--primary-dark', adjust(primary, -20));
    root.style.setProperty('--primary-darker', adjust(primary, -30));
    root.style.setProperty('--primary-deep', adjust(primary, -40));
    root.style.setProperty('--primary-50', `rgba(${toRgbStr(primary)}, 0.05)`);
    root.style.setProperty('--primary-100', `rgba(${toRgbStr(primary)}, 0.1)`);
    root.style.setProperty('--primary-200', `rgba(${toRgbStr(primary)}, 0.2)`);
    root.style.setProperty('--primary-300', `rgba(${toRgbStr(primary)}, 0.3)`);
    root.style.setProperty('--primary-400', `rgba(${toRgbStr(primary)}, 0.5)`);

    // Dynamic Tailwind Cyan Overrides (mapped to secondary)
    root.style.setProperty('--secondary', secondary);
    root.style.setProperty('--secondary-hover', adjust(secondary, -10));
    root.style.setProperty('--secondary-dark', adjust(secondary, -20));
    root.style.setProperty('--secondary-darker', adjust(secondary, -30));
    root.style.setProperty('--secondary-deep', adjust(secondary, -40));
    root.style.setProperty('--secondary-50', `rgba(${toRgbStr(secondary)}, 0.05)`);
    root.style.setProperty('--secondary-100', `rgba(${toRgbStr(secondary)}, 0.1)`);
    root.style.setProperty('--secondary-200', `rgba(${toRgbStr(secondary)}, 0.2)`);
    root.style.setProperty('--secondary-300', `rgba(${toRgbStr(secondary)}, 0.3)`);
    root.style.setProperty('--secondary-400', `rgba(${toRgbStr(secondary)}, 0.5)`);

    // Brand Font loader
    if (settings.brandFont) {
      const fontName = settings.brandFont.trim();
      const fontId = 'google-brand-font';
      let link = document.getElementById(fontId) as HTMLLinkElement;
      if (!link) {
        link = document.createElement('link');
        link.id = fontId;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
      }
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@400;500;700;800;900&display=swap`;
    }
  }, [settings.primaryColor, settings.secondaryColor, settings.gradientStart, settings.gradientEnd, settings.textColor, settings.priceColor, settings.brandFont]);

  // Initial Load from Supabase (if configured)
  useEffect(() => {
    async function loadData() {
      const client = getSupabaseClient();
      if (!client) {
        setSupabaseStatus('not_configured');
        return;
      }

      setIsSyncing(true);
      try {
        // Test query to see if store_settings exists
        const { error: testError } = await client.from('store_settings').select('key').limit(1);
        if (testError) {
          if (testError.code === 'PGRST116') {
            // Table exists but is empty
            setSupabaseStatus('connected');
          } else if (testError.message.includes('relation "store_settings" does not exist')) {
            setSupabaseStatus('tables_missing');
            setIsSyncing(false);
            return;
          } else {
            setSupabaseStatus('error');
            setIsSyncing(false);
            return;
          }
        } else {
          setSupabaseStatus('connected');
        }

        // Fetch settings
        const { data: settingsData } = await client.from('store_settings').select('value').eq('key', 'default').maybeSingle();
        if (settingsData && settingsData.value) {
          setSettings(prev => ({ ...prev, ...settingsData.value }));
        }

        // Fetch categories and items
        const { data: catsData } = await client.from('categories').select('*').order('sortOrder', { ascending: true });
        const { data: itemsData } = await client.from('menu_items').select('*');

        const dbCats = (catsData || []).map(mapDbToCategory);
        const dbItems = (itemsData || []).map(mapDbToMenuItem);

        if (dbCats.length === 0 && dbItems.length === 0) {
          // If the remote database tables are empty, and we have local data, auto-push to initialize the database
          if (categories.length > 0 || menuItems.length > 0) {
            console.log('Remote database is empty. Auto-initializing Supabase from local data...');
            await client.from('store_settings').upsert({ key: 'default', value: settings });
            
            if (categories.length > 0) {
              await client.from('categories').upsert(
                categories.map((c, i) => ({
                  id: c.id,
                  name: c.name,
                  emoji: c.emoji || '',
                  emojiType: c.emojiType || 'emoji',
                  displayMode: c.displayMode || 'image-name',
                  description: c.description || '',
                  sortOrder: c.sortOrder ?? i
                }))
              );
            }
            if (menuItems.length > 0) {
              await client.from('menu_items').upsert(menuItems.map(mapMenuItemToDb));
            }
          }
        } else {
          // Load from the database (it is the single source of truth)
          setCategories(dbCats);
          setMenuItems(dbItems);
        }
      } catch (err) {
        console.error('Failed to load from Supabase:', err);
        setSupabaseStatus('error');
      } finally {
        setIsSyncing(false);
      }
    }
    loadData();
  }, []);

  const login = (code: string) => { if (code === ADMIN_CODE) { setIsAdmin(true); return true; } return false; };
  const logout = () => setIsAdmin(false);

  // Dynamic Reconnection for Admin Credentials Setup
  const reconnectSupabase = async (url?: string, anonKey?: string): Promise<boolean> => {
    setIsSyncing(true);
    try {
      const client = initSupabase(url, anonKey);
      if (!client) {
        setSupabaseStatus('not_configured');
        setIsSyncing(false);
        return false;
      }
      
      // Test the new connection
      const { error } = await client.from('store_settings').select('key').limit(1);
      if (error) {
        if (error.code === 'PGRST116') {
          setSupabaseStatus('connected');
        } else if (error.message.includes('relation "store_settings" does not exist')) {
          setSupabaseStatus('tables_missing');
          setIsSyncing(false);
          return true; // Connection works but tables need creation
        } else {
          setSupabaseStatus('error');
          setIsSyncing(false);
          return false;
        }
      } else {
        setSupabaseStatus('connected');
      }
      
      // Fetch fresh settings
      const { data: settingsData } = await client.from('store_settings').select('value').eq('key', 'default').maybeSingle();
      if (settingsData && settingsData.value) {
        setSettings(prev => ({ ...prev, ...settingsData.value }));
      }
      // Fetch fresh categories
      const { data: catsData } = await client.from('categories').select('*').order('sortOrder', { ascending: true });
      if (catsData && catsData.length > 0) {
        setCategories(catsData.map(mapDbToCategory));
      }
      // Fetch fresh items
      const { data: itemsData } = await client.from('menu_items').select('*');
      if (itemsData && itemsData.length > 0) {
        setMenuItems(itemsData.map(mapDbToMenuItem));
      }
      
      setIsSyncing(false);
      return true;
    } catch (err) {
      console.error(err);
      setSupabaseStatus('error');
      setIsSyncing(false);
      return false;
    }
  };

  // Push Local Data to Supabase
  const pushLocalDataToSupabase = async (): Promise<{ success: boolean; message: string }> => {
    const client = getSupabaseClient();
    if (!client) return { success: false, message: 'Supabase غير مهيأ. يرجى ضبط بيانات الاتصال.' };
    
    setIsSyncing(true);
    try {
      // 1. Upload settings
      const { error: settingsErr } = await client.from('store_settings').upsert({
        key: 'default',
        value: settings
      });
      if (settingsErr) throw settingsErr;

      // 2. Upload categories
      if (categories.length > 0) {
        const { error: catsErr } = await client.from('categories').upsert(
          categories.map((c, i) => ({
            id: c.id,
            name: c.name,
            emoji: c.emoji || '',
            emojiType: c.emojiType || 'emoji',
            displayMode: c.displayMode || 'image-name',
            description: c.description || '',
            sortOrder: c.sortOrder ?? i
          }))
        );
        if (catsErr) throw catsErr;
      }

      // 3. Upload menu items
      if (menuItems.length > 0) {
        const { error: itemsErr } = await client.from('menu_items').upsert(
          menuItems.map(m => ({
            id: m.id,
            name: m.name,
            nameEn: m.nameEn || '',
            category: m.category,
            price: m.price,
            description: m.description || '',
            dietary: m.dietary || [],
            calories: m.calories || 0,
            images: m.images || [],
            colorClass: m.colorClass || '',
            optionGroups: m.optionGroups || [],
            featured: m.featured || false,
            badge: m.badge || '',
            prepTime: m.prepTime || '',
            qualityLabel: m.qualityLabel || '',
            showCalories: m.showCalories !== false,
            showPrepTime: m.showPrepTime !== false,
            showQuality: m.showQuality !== false,
            unit: m.unit || '',
            packaging: m.packaging || '',
            outOfStock: m.outOfStock || false,
            sku: m.sku || '',
            orderCount: m.orderCount || 0,
            hidden: m.hidden || false
          }))
        );
        if (itemsErr) throw itemsErr;
      }

      setSupabaseStatus('connected');
      setIsSyncing(false);
      return { success: true, message: 'تمت مزامنة ورفع جميع البيانات المحلية لـ Supabase بنجاح! 🎉' };
    } catch (err) {
      console.error(err);
      setIsSyncing(false);
      return { success: false, message: `فشل الرفع: ${err instanceof Error ? err.message : 'خطأ غير معروف'}` };
    }
  };

  // Pull Data from Supabase
  const pullDataFromSupabase = async (): Promise<{ success: boolean; message: string }> => {
    const client = getSupabaseClient();
    if (!client) return { success: false, message: 'Supabase غير مهيأ. يرجى ضبط بيانات الاتصال.' };
    
    setIsSyncing(true);
    try {
      const { data: settingsData, error: setErr } = await client.from('store_settings').select('value').eq('key', 'default').maybeSingle();
      if (setErr) throw setErr;
      if (settingsData && settingsData.value) {
        setSettings(prev => ({ ...prev, ...settingsData.value }));
      }

      const { data: catsData, error: catsErr } = await client.from('categories').select('*').order('sortOrder', { ascending: true });
      if (catsErr) throw catsErr;
      if (catsData && catsData.length > 0) {
        setCategories(catsData.map(mapDbToCategory));
      }

      const { data: itemsData, error: itemsErr } = await client.from('menu_items').select('*');
      if (itemsErr) throw itemsErr;
      if (itemsData && itemsData.length > 0) {
        setMenuItems(itemsData.map(mapDbToMenuItem));
      }

      setSupabaseStatus('connected');
      setIsSyncing(false);
      return { success: true, message: 'تم سحب وتحديث جميع البيانات محلياً من Supabase بنجاح! 📥' };
    } catch (err) {
      console.error(err);
      setIsSyncing(false);
      return { success: false, message: `فشل السحب: ${err instanceof Error ? err.message : 'خطأ غير معروف'}` };
    }
  };

  /* ── Background Sync CRUD operations ── */
  const addCategory = async (cat: Category) => {
    setCategories(prev => [...prev, cat]);
    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected') {
      try {
        await client.from('categories').upsert({
          id: cat.id,
          name: cat.name,
          emoji: cat.emoji || '',
          emojiType: cat.emojiType || 'emoji',
          displayMode: cat.displayMode || 'image-name',
          description: cat.description || '',
          sortOrder: cat.sortOrder || 0
        });
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const updateCategory = async (id: string, patch: Partial<Category>) => {
    let updatedCat: Category | null = null;
    setCategories(prev => prev.map(c => {
      if (c.id === id) {
        updatedCat = { ...c, ...patch };
        return updatedCat;
      }
      return c;
    }));

    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected' && updatedCat) {
      try {
        await client.from('categories').upsert(updatedCat);
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const deleteCategory = async (id: string) => {
    setCategories(prev => prev.filter(c => c.id !== id));
    setMenuItems(prev => prev.filter(m => m.category !== id));

    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected') {
      try {
        // Delete items under this category too
        await client.from('menu_items').delete().eq('category', id);
        await client.from('categories').delete().eq('id', id);
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const addMenuItem = async (item: MenuItem) => {
    setMenuItems(prev => [...prev, item]);
    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected') {
      try {
        await client.from('menu_items').upsert(mapMenuItemToDb(item));
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const updateMenuItem = async (id: string, patch: Partial<MenuItem>) => {
    let updatedItem: MenuItem | null = null;
    setMenuItems(prev => prev.map(m => {
      if (m.id === id) {
        updatedItem = { ...m, ...patch };
        return updatedItem;
      }
      return m;
    }));

    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected' && updatedItem) {
      try {
        await client.from('menu_items').upsert(mapMenuItemToDb(updatedItem));
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const deleteMenuItem = async (id: string) => {
    setMenuItems(prev => prev.filter(m => m.id !== id));
    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected') {
      try {
        await client.from('menu_items').delete().eq('id', id);
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const replaceCategories = async (cats: Category[]) => {
    setCategories(cats);
    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected' && cats.length > 0) {
      try {
        await client.from('categories').upsert(
          cats.map((c, i) => ({
            id: c.id,
            name: c.name,
            emoji: c.emoji || '',
            emojiType: c.emojiType || 'emoji',
            displayMode: c.displayMode || 'image-name',
            description: c.description || '',
            sortOrder: c.sortOrder ?? i
          }))
        );
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const replaceMenuItems = async (items: MenuItem[]) => {
    setMenuItems(items);
    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected' && items.length > 0) {
      try {
        await client.from('menu_items').upsert(items.map(mapMenuItemToDb));
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  const fullReplaceData = async (cats: Category[], items: MenuItem[], newSettings?: StoreSettings) => {
    setIsSyncing(true);
    setCategories(cats);
    setMenuItems(items);
    if (newSettings) setSettings(newSettings);

    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected') {
      try {
        // Clear old database records entirely
        await client.from('menu_items').delete().neq('id', '_dummy_');
        await client.from('categories').delete().neq('id', '_dummy_');

        // Insert new ones
        if (cats.length > 0) {
          await client.from('categories').upsert(
            cats.map((c, i) => ({
              id: c.id,
              name: c.name,
              emoji: c.emoji || '',
              emojiType: c.emojiType || 'emoji',
              displayMode: c.displayMode || 'image-name',
              description: c.description || '',
              sortOrder: c.sortOrder ?? i
            }))
          );
        }

        if (items.length > 0) {
          await client.from('menu_items').upsert(items.map(mapMenuItemToDb));
        }

        if (newSettings) {
          await client.from('store_settings').upsert({
            key: 'default',
            value: newSettings
          });
        }
      } catch (err) {
        console.error('Supabase Full Replace Error:', err);
      } finally {
        setIsSyncing(false);
      }
    } else {
      setIsSyncing(false);
    }
  };

  const addToCart = (item: MenuItem, selectedOptions: OptionItem[]) => {
    // Increment order counter
    incrementOrderCount(item.id, item.orderCount || 0);
    setCart(prev => {
      const dup = prev.findIndex(ci => {
        if (ci.menuItem.id !== item.id) return false;
        if (ci.selectedOptions.length !== selectedOptions.length) return false;
        return ci.selectedOptions.every(o => selectedOptions.some(s => s.id === o.id));
      });
      if (dup !== -1) { const u = [...prev]; u[dup] = { ...u[dup], quantity: u[dup].quantity + 1 }; return u; }
      return [...prev, { id: `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2,6)}`, menuItem: item, selectedOptions, quantity: 1, notes: '' }];
    });
  };
  
  const updateCartQuantity = (id: string, delta: number) => setCart(prev => prev.map(ci => ci.id === id ? { ...ci, quantity: Math.max(0, ci.quantity + delta) } : ci).filter(ci => ci.quantity > 0));
  const removeFromCart = (id: string) => setCart(prev => prev.filter(ci => ci.id !== id));
  const updateCartNotes = (id: string, notes: string) => setCart(prev => prev.map(ci => ci.id === id ? { ...ci, notes } : ci));
  const clearCart = () => setCart([]);
  
  const updateSettings = async (s: Partial<StoreSettings>) => {
    const updated = { ...settings, ...s };
    setSettings(updated);
    
    const client = getSupabaseClient();
    if (client && supabaseStatus === 'connected') {
      try {
        await client.from('store_settings').upsert({
          key: 'default',
          value: updated
        });
      } catch (err) {
        console.error('Supabase Sync Error:', err);
      }
    }
  };

  /* ═══ Featured Items — resolved list ═══ */
  const featuredItems = useMemo(() => {
    const cfg = settings.featured || DEFAULT_FEATURED;
    if (!cfg.enabled) return [];
    // If admin has manually curated the list
    if (cfg.itemIds && cfg.itemIds.length > 0) {
      return cfg.itemIds.map(id => menuItems.find(m => m.id === id)).filter(Boolean) as MenuItem[];
    }
    // Fallback: use items with featured flag
    return menuItems.filter(m => m.featured);
  }, [menuItems, settings.featured]);

  /* ═══ Discount ═══ */
  const discountResult = useMemo<DiscountResult>(() => {
    const totalItems = cart.reduce((s, ci) => s + ci.quantity, 0);
    const subtotalRaw = cart.reduce((t, ci) => t + calcUnitPrice(ci.menuItem.price, ci.selectedOptions) * ci.quantity, 0);

    // Only use ENABLED tiers (not hidden ones for calculation — hidden means hidden from UI only)
    // But EACH tier only checks its OWN type (items or value) — never cross-check
    const allTiers = [...(settings.discountTiers || [])].sort((a, b) => {
      const aVal = (a.discountType === 'value') ? (a.minValue || 0) : a.minItems;
      const bVal = (b.discountType === 'value') ? (b.minValue || 0) : b.minItems;
      return aVal - bVal;
    });

    if (!settings.discountEnabled || allTiers.length === 0) {
      return { totalItems, currentTier: null, nextTier: allTiers[0] || null, discountPercent: 0, discountAmount: 0, progressToNext: 0, itemsToNextTier: allTiers[0]?.minItems || 0 };
    }

    // Find best matching tier — only match tiers of matching type
    let currentTier: DiscountTier | null = null;
    let nextTier: DiscountTier | null = null;

    for (let i = allTiers.length - 1; i >= 0; i--) {
      const tier = allTiers[i];
      let met = false;
      if (tier.discountType === 'value') {
        met = subtotalRaw >= (tier.minValue || 0);
      } else {
        // items type — only check items, never value
        met = totalItems >= tier.minItems;
      }
      if (met) {
        currentTier = tier;
        // Find next tier of SAME type only
        for (let j = i + 1; j < allTiers.length; j++) {
          if ((allTiers[j].discountType || 'items') === (tier.discountType || 'items')) {
            nextTier = allTiers[j]; break;
          }
        }
        break;
      }
    }

    // If no current tier, find first tier to aim for
    if (!currentTier) {
      nextTier = allTiers[0];
    }

    const discountPercent = currentTier?.discountPercent || 0;
    const subtotal = subtotalRaw;
    const discountAmount = subtotal * (discountPercent / 100);
    let progressToNext = 0, itemsToNextTier = 0;
    if (nextTier) { const prevMin = currentTier?.minItems || 0; progressToNext = Math.min(100, Math.max(0, ((totalItems - prevMin) / (nextTier.minItems - prevMin)) * 100)); itemsToNextTier = nextTier.minItems - totalItems; }
    else if (currentTier) { progressToNext = 100; }
    return { totalItems, currentTier, nextTier, discountPercent, discountAmount, progressToNext, itemsToNextTier };
  }, [cart, settings.discountTiers, settings.discountEnabled]);

  /* WhatsApp */
  const sendWhatsAppOrder = (deliveryMethod: string, name: string, phone: string, address: string) => {
    const storeName = settings.brandText || T.footerBrandName || 'PerfectChef';
    let msg = `*طلب جديد - ${storeName}*\n`;
    msg += `--------------------------------\n`;
    msg += `الاسم: *${name}*\n`;
    msg += `الهاتف: *${phone}*\n`;
    msg += `نوع الطلب: *${deliveryMethod === 'delivery' ? 'توصيل' : 'استلام'}*\n`;
    if (deliveryMethod === 'delivery' && address) msg += `العنوان: *${address}*\n`;
    msg += `--------------------------------\n`;
    msg += `*تفاصيل الطلب:*\n\n`;
    let subtotal = 0;
    cart.forEach((ci, i) => {
      const unitPrice = calcUnitPrice(ci.menuItem.price, ci.selectedOptions);
      const lineTotal = unitPrice * ci.quantity;
      subtotal += lineTotal;
      msg += `${i+1}. *${ci.menuItem.name}*`;
      if (ci.menuItem.nameEn) msg += ` - ${ci.menuItem.nameEn}`;
      msg += `\n`;
      if (ci.menuItem.sku) msg += `    الكود: ${ci.menuItem.sku}\n`;
      // Price line — clean format
      if (ci.menuItem.unit) {
        msg += `    ${unitPrice.toFixed(2)} ر.س / ${ci.menuItem.unit}\n`;
        msg += `    الكمية: ${ci.quantity}\n`;
      } else {
        msg += `    ${unitPrice.toFixed(2)} ر.س × ${ci.quantity}\n`;
      }
      msg += `    *الاجمالي: ${lineTotal.toFixed(2)} ر.س*\n`;
      if (ci.menuItem.packaging) msg += `    التعبئة: ${ci.menuItem.packaging}\n`;
      if (ci.selectedOptions.length > 0) msg += `    الاضافات: ${ci.selectedOptions.map(o => `${o.name}${o.price > 0 ? ` (+${o.price})` : ''}`).join(' , ')}\n`;
      if (ci.notes) msg += `    ملاحظة: ${ci.notes}\n`;
      msg += `\n`;
    });
    const { discountPercent, discountAmount } = discountResult;
    const afterDiscount = subtotal - discountAmount; const tax = afterDiscount * 0.15;
    const freeLimit = settings.freeDeliveryMin ?? 200;
    const defDeliveryFee = settings.deliveryFee ?? 15;
    const isFreeDelivery = afterDiscount >= freeLimit;
    const deliveryFee = deliveryMethod === 'delivery' ? (isFreeDelivery ? 0 : defDeliveryFee) : 0;
    msg += `--------------------------------\n`;
    msg += `المجموع الفرعي: ${subtotal.toFixed(2)} ر.س\n`;
    if (discountPercent > 0) msg += `خصم الكمية (${discountPercent}%): -${discountAmount.toFixed(2)} ر.س\n`;
    msg += `الضريبة (15%): ${tax.toFixed(2)} ر.س\n`;
    if (deliveryFee > 0) msg += `رسوم التوصيل: ${deliveryFee.toFixed(2)} ر.س\n`;
    if (isFreeDelivery && deliveryMethod === 'delivery') msg += `التوصيل: مجاني\n`;
    msg += `--------------------------------\n`;
    msg += `*الاجمالي: ${(afterDiscount + tax + deliveryFee).toFixed(2)} ر.س*\n\n`;
    msg += `شكرا لاختياركم ${storeName}`;
    window.open(`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <AppContext.Provider value={{
      isAdmin, login, logout,
      categories, addCategory, updateCategory, deleteCategory, replaceCategories,
      menuItems, addMenuItem, updateMenuItem, deleteMenuItem, replaceMenuItems,
      cart, addToCart, updateCartQuantity, removeFromCart, updateCartNotes, clearCart,
      settings, updateSettings, featuredItems, discountResult, sendWhatsAppOrder,
      
      // Supabase
      supabaseStatus, isSyncing, pushLocalDataToSupabase, pullDataFromSupabase, reconnectSupabase,
      fullReplaceData
    }}>{children}</AppContext.Provider>
  );
}


export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
