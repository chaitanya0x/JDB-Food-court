import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').default(''),
  phone: text('phone').default(''),
  role: text('role').notNull().default('customer'), // 'admin' | 'customer'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameTe: text('name_te').notNull(),
  nameHi: text('name_hi').notNull(),
  description: text('description').default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'cascade' })
    .notNull(),
  slug: text('slug').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameTe: text('name_te').notNull(),
  nameHi: text('name_hi').notNull(),
  descriptionEn: text('description_en').notNull(),
  descriptionTe: text('description_te').notNull(),
  descriptionHi: text('description_hi').notNull(),
  priceInr: integer('price_inr').notNull(),
  unitLabel: text('unit_label').notNull().default('1 Pack'),
  stockQty: integer('stock_qty').notNull().default(20),
  lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
  imageUrl: text('image_url').notNull(),
  isAvailable: boolean('is_available').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(false),
  isTodaysSpecial: boolean('is_todays_special').notNull().default(false),
  isDemoData: boolean('is_demo_data').notNull().default(true),
  variantsJson: text('variants_json').default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email').default(''),
  deliveryType: text('delivery_type').notNull().default('delivery'), // 'delivery' | 'pickup'
  deliveryAddress: text('delivery_address').default(''),
  landmark: text('landmark').default(''),
  deliveryLat: doublePrecision('delivery_lat'),
  deliveryLng: doublePrecision('delivery_lng'),
  distanceKm: doublePrecision('distance_km').notNull().default(0),
  subtotalInr: integer('subtotal_inr').notNull(),
  discountInr: integer('discount_inr').notNull().default(0),
  couponCode: text('coupon_code').default(''),
  gstInr: integer('gst_inr').notNull().default(0),
  deliveryFeeInr: integer('delivery_fee_inr').notNull().default(0),
  totalInr: integer('total_inr').notNull(),
  paymentMethod: text('payment_method').notNull().default('COD'),
  status: text('status').notNull().default('order_received'),
  // 'order_received' | 'order_confirmed' | 'preparing' | 'ready_out_for_delivery' | 'delivered' | 'cancelled'
  specialInstructions: text('special_instructions').default(''),
  preferredDeliveryTime: text('preferred_delivery_time').default('As soon as possible'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  unitPriceInr: integer('unit_price_inr').notNull(),
  quantity: integer('quantity').notNull(),
  customizationJson: text('customization_json').default('{}'),
  lineTotalInr: integer('line_total_inr').notNull(),
});

export const customCakeBookings = pgTable('custom_cake_bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email').default(''),
  flavour: text('flavour').notNull(),
  weightKg: text('weight_kg').notNull(),
  eggType: text('egg_type').notNull().default('Eggless'),
  designPreference: text('design_preference').notNull(),
  cakeMessage: text('cake_message').default(''),
  eventDate: text('event_date').notNull(),
  eventTime: text('event_time').notNull(),
  specialInstructions: text('special_instructions').default(''),
  referenceImageData: text('reference_image_data').default(''),
  layeredSvgData: text('layered_svg_data').default(''),
  quotedPriceInr: integer('quoted_price_inr'),
  status: text('status').notNull().default('pending_quote'),
  // 'pending_quote' | 'quoted' | 'approved' | 'preparing' | 'completed' | 'cancelled'
  adminNotes: text('admin_notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  changeQty: integer('change_qty').notNull(),
  previousQty: integer('previous_qty').notNull(),
  newQty: integer('new_qty').notNull(),
  reason: text('reason').notNull(),
  performedBy: text('performed_by').notNull().default('system'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').notNull().default('percent'), // 'percent' | 'flat'
  discountValue: integer('discount_value').notNull(),
  minOrderInr: integer('min_order_inr').notNull().default(0),
  maxDiscountInr: integer('max_discount_inr').notNull().default(500),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const promotions = pgTable('promotions', {
  id: serial('id').primaryKey(),
  titleEn: text('title_en').notNull(),
  titleTe: text('title_te').notNull(),
  titleHi: text('title_hi').notNull(),
  subtitle: text('subtitle').notNull(),
  promoType: text('promo_type').notNull().default('combo'), // 'festival' | 'birthday' | 'bogo' | 'combo' | 'banner'
  bannerImageUrl: text('banner_image_url').default(''),
  svgBannerData: text('svg_banner_data').default(''),
  badgeText: text('badge_text').default('Special Offer'),
  startsAt: text('starts_at').notNull(),
  endsAt: text('ends_at').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  showOnTv: boolean('show_on_tv').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customerEnquiries = pgTable('customer_enquiries', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customerReviews = pgTable('customer_reviews', {
  id: serial('id').primaryKey(),
  customerName: text('customer_name').notNull(),
  location: text('location').notNull().default('Eluru'),
  rating: integer('rating').notNull().default(5),
  comment: text('comment').notNull(),
  isApproved: boolean('is_approved').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationsLog = pgTable('notifications_log', {
  id: serial('id').primaryKey(),
  channel: text('channel').notNull(), // 'whatsapp' | 'email'
  recipient: text('recipient').notNull(),
  eventType: text('event_type').notNull(),
  referenceCode: text('reference_code').default(''),
  status: text('status').notNull(), // 'sent' | 'not_configured' | 'failed'
  details: text('details').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessSettings = pgTable('business_settings', {
  id: serial('id').primaryKey(),
  shopName: text('shop_name').notNull().default('JDB Bakery and Food Stall'),
  tagline: text('tagline').notNull().default('Taste the Happiness!'),
  ownerName: text('owner_name').notNull().default('K. Durga Rao Garu'),
  shopAddress: text('shop_address')
    .notNull()
    .default('Duggirala Center, Eluru, Andhra Pradesh, India (Update exact door/street in Admin)'),
  nearbyLandmarks: text('nearby_landmarks')
    .notNull()
    .default('Duggirala Center · Main Road Junction, Eluru'),
  googleMapsUrl: text('google_maps_url')
    .notNull()
    .default('https://maps.app.goo.gl/dEZ6BeWVtnhQYJTw7'),
  shopLat: doublePrecision('shop_lat').notNull().default(16.7107),
  shopLng: doublePrecision('shop_lng').notNull().default(81.0952),
  freeDeliveryRadiusKm: doublePrecision('free_delivery_radius_km').notNull().default(3),
  extraKmRateInr: integer('extra_km_rate_inr').notNull().default(8),
  whatsappNumber: text('whatsapp_number').notNull().default('+91 90008 12617'),
  businessEmail: text('business_email').notNull().default('heychaitanya.1@gmail.com'),
  openingHours: text('opening_hours').notNull().default('Daily: 8:00 AM – 10:30 PM'),
  gstPercent: doublePrecision('gst_percent').notNull().default(5),
  codEnabled: boolean('cod_enabled').notNull().default(true),
  announcementText: text('announcement_text')
    .notNull()
    .default('Open Daily 8:00 AM – 10:30 PM at Duggirala Center, Eluru — Come directly & visit our store! Free Cash on Delivery ≤ 3 km'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  stockMovements: many(stockMovements),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  product: one(products, {
    fields: [stockMovements.productId],
    references: [products.id],
  }),
  order: one(orders, {
    fields: [stockMovements.orderId],
    references: [orders.id],
  }),
}));
