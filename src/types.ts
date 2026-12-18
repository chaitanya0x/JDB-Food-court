export type Lang = 'en' | 'te' | 'hi';

export const INSTAGRAM_URL =
  'https://www.instagram.com/jdb_foodcourt?lqvp=bWJxZGF3NHpqMmZ3';

export const WHATSAPP_DEFAULT_MSG =
  "Namaste JDB Bakery! I'd like to enquire / order fresh items from Duggirala Center, Eluru.";

export type AppView =
  | 'home'
  | 'menu'
  | 'custom-cakes'
  | 'track'
  | 'about'
  | 'admin';

export interface Category {
  id: number;
  slug: string;
  nameEn: string;
  nameTe: string;
  nameHi: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductVariant {
  label: string;
  priceInr: number;
}

export interface Product {
  id: number;
  categoryId: number;
  slug: string;
  nameEn: string;
  nameTe: string;
  nameHi: string;
  descriptionEn: string;
  descriptionTe: string;
  descriptionHi: string;
  priceInr: number;
  unitLabel: string;
  stockQty: number;
  lowStockThreshold: number;
  imageUrl: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isTodaysSpecial: boolean;
  isDemoData: boolean;
  variantsJson: string | null;
}

export interface Promotion {
  id: number;
  titleEn: string;
  titleTe: string;
  titleHi: string;
  subtitle: string;
  promoType: string;
  bannerImageUrl: string | null;
  svgBannerData: string | null;
  badgeText: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  showOnTv: boolean;
}

export interface Review {
  id: number;
  customerName: string;
  location: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface BusinessSettings {
  id: number;
  shopName: string;
  tagline: string;
  ownerName: string;
  shopAddress: string;
  nearbyLandmarks: string;
  googleMapsUrl: string;
  shopLat: number;
  shopLng: number;
  freeDeliveryRadiusKm: number;
  extraKmRateInr: number;
  whatsappNumber: string;
  businessEmail: string;
  openingHours: string;
  gstPercent: number;
  codEnabled: boolean;
  announcementText: string;
}

export interface CartItem {
  key: string;
  product: Product;
  quantity: number;
  variantLabel?: string;
  unitPriceInr: number;
  cakeMessage?: string;
}

export interface OrderRecord {
  id: number;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  deliveryType: string;
  deliveryAddress: string | null;
  landmark: string | null;
  distanceKm: number;
  subtotalInr: number;
  discountInr: number;
  couponCode: string | null;
  gstInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  paymentMethod: string;
  status: string;
  specialInstructions: string | null;
  preferredDeliveryTime: string | null;
  createdAt: string;
  items?: Array<{
    id: number;
    productName: string;
    unitPriceInr: number;
    quantity: number;
    lineTotalInr: number;
    customizationJson: string | null;
  }>;
}

export interface CustomCakeBooking {
  id: number;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  flavour: string;
  weightKg: string;
  eggType: string;
  designPreference: string;
  cakeMessage: string | null;
  eventDate: string;
  eventTime: string;
  specialInstructions: string | null;
  referenceImageData: string | null;
  layeredSvgData: string | null;
  quotedPriceInr: number | null;
  status: string;
  adminNotes: string | null;
  createdAt: string;
}

export interface BootstrapPayload {
  categories: Category[];
  products: Product[];
  promotions: Promotion[];
  settings: BusinessSettings;
  reviews: Review[];
  integrations: {
    whatsappCloudConfigured: boolean;
    resendConfigured: boolean;
    mapsConfigured: boolean;
  };
}
