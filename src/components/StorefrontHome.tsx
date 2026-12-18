import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Cake,
  Check,
  Clock,
  ExternalLink,
  Flame,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import {
  INSTAGRAM_URL,
  WHATSAPP_DEFAULT_MSG,
  type AppView,
  type BootstrapPayload,
  type Category,
  type Lang,
  type Product,
} from '../types.ts';
import { UI_COPY } from '../i18n/translations.ts';
import { BakeryImage } from './MotionUI.tsx';
import { StoreMap } from './StoreMap.tsx';
import { parseVariants } from './ProductDetailModal.tsx';
import { apiFetch } from '../lib/api.ts';

interface StorefrontProps {
  data: BootstrapPayload;
  lang: Lang;
  onNavigate: (view: AppView) => void;
  selectedCategorySlug: string;
  onSelectCategorySlug: (slug: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onReviewPosted: () => Promise<void>;
}

const CATEGORY_PREVIEW_IMAGE: Record<string, string> = {
  cakes: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
  'bakery-items': '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.27_PM_b869fb8f.jpeg',
  snacks: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
  beverages: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
  'sweets-hots': '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
  'additional-products': '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM__1__a245a15f.jpeg',
};

function getLocalizedCat(cat: Category, lang: Lang) {
  return lang === 'te' ? cat.nameTe : lang === 'hi' ? cat.nameHi : cat.nameEn;
}

function getLocalizedProdName(p: Product, lang: Lang) {
  return lang === 'te' ? p.nameTe : lang === 'hi' ? p.nameHi : p.nameEn;
}

const ProductCard: React.FC<{
  product: Product;
  category?: Category;
  lang: Lang;
  onOpen: (p: Product) => void;
  onQuickAdd: (p: Product) => void;
}> = ({ product, category, lang, onOpen, onQuickAdd }) => {
  const copy = UI_COPY[lang];
  const [added, setAdded] = useState(false);
  const title = getLocalizedProdName(product, lang);
  const catLabel = category ? getLocalizedCat(category, lang) : 'JDB Bakery';
  const outOfStock = !product.isAvailable || product.stockQty <= 0;

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl bg-white border border-[#4B1F0F]/12 shadow-xs hover:shadow-md overflow-hidden flex flex-col justify-between group transition-shadow"
    >
      <div>
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="block w-full aspect-[4/3] overflow-hidden bg-[#F3E6D2] cursor-pointer"
        >
          <BakeryImage
            src={product.imageUrl}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </button>

        <div className="p-4 space-y-1.5">
          <p className="text-[11px] font-medium text-[#4B1F0F]/60 truncate">
            {catLabel} · {product.unitLabel} ·{' '}
            {outOfStock ? copy.outOfStock : `${product.stockQty} left`}
          </p>
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="text-left font-bold text-base text-[#4B1F0F] hover:underline line-clamp-1 cursor-pointer block w-full"
          >
            {title}
          </button>
          <p className="text-xs text-[#4B1F0F]/70 line-clamp-2 min-h-[2rem]">
            {lang === 'te'
              ? product.descriptionTe
              : lang === 'hi'
              ? product.descriptionHi
              : product.descriptionEn}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-2.5 flex items-center justify-between gap-2 border-t border-[#4B1F0F]/8">
        <div>
          <span className="text-lg font-bold font-mono tabular-nums text-[#4B1F0F]">
            ₹{product.priceInr}
          </span>
          {product.isDemoData && (
            <span className="block text-[10px] text-[#4B1F0F]/55">Starter demo rate</span>
          )}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          disabled={outOfStock}
          onClick={() => {
            onQuickAdd(product);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 750);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-xs font-semibold hover:bg-[#3A170B] disabled:opacity-45 transition-colors cursor-pointer"
        >
          {added ? <Check className="w-3.5 h-3.5 text-[#F5B82E]" /> : <ShoppingBag className="w-3.5 h-3.5" />}
          <span>{outOfStock ? copy.outOfStock : added ? 'Added' : copy.addToCart}</span>
        </motion.button>
      </div>
    </motion.article>
  );
};

export const StorefrontHome: React.FC<StorefrontProps> = ({
  data,
  lang,
  onNavigate,
  onSelectCategorySlug,
  onOpenProduct,
  onQuickAdd,
  onReviewPosted,
}) => {
  const copy = UI_COPY[lang];
  const catById = useMemo(
    () => Object.fromEntries(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );
  const featuredProducts = useMemo(
    () => data.products.filter((p) => p.isFeatured && p.isAvailable).slice(0, 8),
    [data.products],
  );

  // Review form state
  const [revName, setRevName] = useState('');
  const [revLoc, setRevLoc] = useState('Eluru');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revStatus, setRevStatus] = useState<string | null>(null);

  // Enquiry form state
  const [enqName, setEnqName] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqFeedback, setEnqFeedback] = useState<{ msg: string; waUrl?: string } | null>(null);

  // Newsletter state
  const [newsEmail, setNewsEmail] = useState('');
  const [newsMsg, setNewsMsg] = useState<string | null>(null);

  const whatsappClean = data.settings.whatsappNumber.replace(/[^\d]/g, '');
  const whatsappGreetingUrl = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    WHATSAPP_DEFAULT_MSG,
  )}`;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevStatus(null);
    const resp = await apiFetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: revName,
        location: revLoc,
        rating: revRating,
        comment: revComment,
      }),
    });
    if (resp.ok) {
      setRevName('');
      setRevComment('');
      setRevStatus('Thank you! Your review is now live.');
      await onReviewPosted();
    } else {
      setRevStatus('Please enter your name and review comment.');
    }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnqFeedback(null);
    const resp = await apiFetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: enqName,
        phone: enqPhone,
        message: enqMessage,
      }),
    });
    const json = (await resp.json()) as { whatsappUrl?: string; error?: string };
    if (resp.ok) {
      setEnqName('');
      setEnqPhone('');
      setEnqMessage('');
      setEnqFeedback({
        msg: 'Enquiry saved! Our Duggirala Center team will reach out shortly.',
        waUrl: json.whatsappUrl,
      });
    } else {
      setEnqFeedback({ msg: json.error || 'Could not send enquiry.' });
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsMsg(null);
    const resp = await apiFetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newsEmail }),
    });
    if (resp.ok) {
      setNewsEmail('');
      setNewsMsg('Subscribed! Watch your inbox for JDB Bakery festive offers.');
    } else {
      setNewsMsg('Please enter a valid email address.');
    }
  };

  return (
    <div className="space-y-16 pb-16 text-[#4B1F0F]">
      {/* 1. Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 rounded-3xl bg-white border border-[#4B1F0F]/12 shadow-sm p-5 sm:p-10 flex flex-col justify-between gap-6"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#4B1F0F]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F5B82E]/25 border border-[#F5B82E]/60">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{data.settings.openingHours}</span>
                </span>
                <span className="text-[#4B1F0F]/70">· {copy.heroTagline}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-[#4B1F0F]">
                {copy.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#4B1F0F]/80 leading-relaxed max-w-xl">
                {copy.heroSubcopy}
              </p>

              <p className="text-xs font-semibold text-[#4B1F0F] bg-[#FFF8EC] border border-[#4B1F0F]/10 rounded-xl px-3.5 py-2.5 inline-flex items-center gap-2">
                <Store className="w-4 h-4 text-[#4B1F0F] shrink-0" />
                <span>{copy.visitDirectly}</span>
              </p>
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategorySlug('cakes');
                    onNavigate('menu');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold hover:bg-[#3A170B] transition-colors shadow-xs cursor-pointer"
                >
                  <span>{copy.shopNow}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategorySlug('all');
                    onNavigate('menu');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F5B82E] text-[#4B1F0F] text-sm font-semibold hover:bg-[#E7AA22] transition-colors shadow-xs cursor-pointer"
                >
                  <span>{copy.exploreMenu}</span>
                </button>
                <a
                  href={whatsappGreetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#4B1F0F]/20 bg-white text-[#4B1F0F] text-sm font-semibold hover:bg-[#F3E6D2]/60 transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-700" />
                  <span>{data.settings.whatsappNumber}</span>
                </a>
              </div>

              <div className="pt-4 border-t border-[#4B1F0F]/10 grid grid-cols-3 gap-2 sm:gap-3 text-xs">
                <div>
                  <p className="font-mono font-bold text-sm sm:text-base text-[#4B1F0F]">₹150+</p>
                  <p className="text-[11px] sm:text-xs text-[#4B1F0F]/65">Normal Cake ½ kg</p>
                </div>
                <div>
                  <p className="font-mono font-bold text-sm sm:text-base text-[#4B1F0F]">₹300+</p>
                  <p className="text-[11px] sm:text-xs text-[#4B1F0F]/65">Cool Cake ½ kg</p>
                </div>
                <div>
                  <p className="font-mono font-bold text-sm sm:text-base text-[#4B1F0F]">
                    ≤ {data.settings.freeDeliveryRadiusKm} km Free
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#4B1F0F]/65">
                    COD · ₹{data.settings.extraKmRateInr}/km extra
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 grid grid-cols-2 gap-3"
          >
            <div className="col-span-2 rounded-3xl overflow-hidden border border-[#4B1F0F]/12 shadow-xs bg-[#F3E6D2] h-64 sm:h-72">
              <BakeryImage
                src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg"
                alt="Decorated Doraemon, Blue Car, Chocolate Rose and celebration cakes at JDB Bakery Eluru"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="rounded-3xl overflow-hidden border border-[#4B1F0F]/12 shadow-xs bg-[#F3E6D2] h-44 sm:h-48">
              <BakeryImage
                src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.26_PM_34f565da.jpeg"
                alt="3-tier heart celebration custom cake at JDB Bakery"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="rounded-3xl overflow-hidden border border-[#4B1F0F]/12 shadow-xs bg-[#F3E6D2] h-44 sm:h-48">
              <BakeryImage
                src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.27_PM_b869fb8f.jpeg"
                alt="JDB Iyengari Bakery Fastfoods and Sweets storefront in Duggirala Center, Eluru"
                className="w-full h-full object-cover"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/60">
              Complete Store Catalogue
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1">{copy.categoriesHeading}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectCategorySlug('all');
              onNavigate('menu');
            }}
            className="text-xs font-semibold underline hover:text-[#3A170B] cursor-pointer"
          >
            View full menu →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {data.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategorySlug(cat.slug);
                onNavigate('menu');
              }}
              className="group text-left rounded-2xl bg-white border border-[#4B1F0F]/12 shadow-xs hover:shadow-md overflow-hidden hover:border-[#4B1F0F]/35 transition-all cursor-pointer"
            >
              <div className="aspect-[4/3] bg-[#F3E6D2] overflow-hidden">
                <BakeryImage
                  src={
                    CATEGORY_PREVIEW_IMAGE[cat.slug] ||
                    '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg'
                  }
                  alt={getLocalizedCat(cat, lang)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3">
                <p className="font-bold text-sm text-[#4B1F0F] line-clamp-1">
                  {getLocalizedCat(cat, lang)}
                </p>
                <p className="text-[11px] text-[#4B1F0F]/65 line-clamp-1 mt-0.5">
                  {cat.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Featured Best-Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/60">
              {copy.demoNote}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1">{copy.featuredHeading}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectCategorySlug('all');
              onNavigate('menu');
            }}
            className="px-4 py-2 rounded-xl bg-[#F3E6D2] text-xs font-semibold hover:bg-[#F5B82E] transition-colors cursor-pointer"
          >
            Browse All {data.products.length} Items
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              category={catById[product.categoryId]}
              lang={lang}
              onOpen={onOpenProduct}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* 4. Meet Proprietor K. Durga Rao Garu — Directly on Main Page */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-white border border-[#4B1F0F]/12 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-4 bg-[#F3E6D2] min-h-[300px]">
            <BakeryImage
              src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.26_PM__1__4f5a75a1.jpeg"
              alt="Proprietor K. Durga Rao Garu at JDB Bakery and Food Stall, Duggirala Center, Eluru"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="lg:col-span-8 p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/65">
                Store Proprietor · Duggirala Center, Eluru
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#4B1F0F]">
                {copy.meetOwnerTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#4B1F0F]/80 leading-relaxed">
                Led by proprietor <strong>{data.settings.ownerName}</strong>,{' '}
                <strong>{data.settings.shopName}</strong> prepares fresh birthday &amp; celebration
                cakes, warm butter rolls, puffs, traditional sweets, and Seethamma pickles every day.
              </p>
              <div className="rounded-2xl bg-[#FFF8EC] border border-[#F5B82E]/60 px-4 py-3 text-xs sm:text-sm font-semibold text-[#4B1F0F] flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  <span>{data.settings.openingHours}</span>
                </span>
                <span className="text-[#4B1F0F]/40">·</span>
                <span>Come directly and visit our store at Duggirala Center, Eluru!</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={whatsappGreetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] text-white text-xs sm:text-sm font-semibold hover:opacity-95"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp {data.settings.whatsappNumber}</span>
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F3E6D2] text-[#4B1F0F] text-xs sm:text-sm font-semibold hover:bg-[#F5B82E] transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>Follow @jdb_foodcourt</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#4B1F0F]/20 text-xs sm:text-sm font-semibold hover:bg-[#FFF8EC] cursor-pointer"
              >
                <span>Store Details &amp; Directions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Special Offers & Scheduled Promotions */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/60">
            Coupons: JDBWELCOME · ELURU50
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold mt-1">{copy.offersHeading}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.promotions.slice(0, 4).map((promo) => (
            <div
              key={promo.id}
              className="rounded-3xl bg-white border border-[#4B1F0F]/12 shadow-xs overflow-hidden flex flex-col justify-between"
            >
              {promo.svgBannerData ? (
                <div
                  className="w-full bg-[#FFF8EC] [&>svg]:w-full [&>svg]:h-52 border-b border-[#4B1F0F]/10"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(promo.svgBannerData, {
                      USE_PROFILES: { svg: true },
                    }),
                  }}
                />
              ) : (
                <BakeryImage
                  src={
                    promo.bannerImageUrl ||
                    '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg'
                  }
                  alt={promo.titleEn}
                  className="w-full h-52 object-cover"
                />
              )}
              <div className="p-5 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4B1F0F]/60">
                  {promo.badgeText || promo.promoType}
                </p>
                <h3 className="text-xl font-bold">
                  {lang === 'te' ? promo.titleTe : lang === 'hi' ? promo.titleHi : promo.titleEn}
                </h3>
                <p className="text-sm text-[#4B1F0F]/75">{promo.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Custom Birthday Cake Ordering Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-[#4B1F0F] text-[#FFF8EC] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-md">
          <div className="lg:col-span-7 p-7 sm:p-11 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#F5B82E]">
                Custom Cake Studio · Reference Upload &amp; SVG Designer
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold">{copy.customCakeCtaTitle}</h2>
              <p className="text-sm sm:text-base text-[#F3E6D2]/90 max-w-xl leading-relaxed">
                {copy.customCakeCtaDesc}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('custom-cakes')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F5B82E] text-[#4B1F0F] text-sm font-bold hover:bg-[#E7AA22] transition-colors cursor-pointer"
              >
                <Cake className="w-4 h-4" />
                <span>{copy.bookCustomCake}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#FFF8EC]/25 text-sm font-semibold hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span>{copy.trackOrderTitle}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[260px]">
            <BakeryImage
              src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.26_PM_34f565da.jpeg"
              alt="Custom 3-tier heart celebration cake crafted at JDB Bakery"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 7. Why Choose JDB Bakery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl sm:text-3xl font-bold">{copy.whyChooseTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Flame,
              title: 'Freshly Baked Daily',
              desc: 'Warm butter rolls, puffs, and chilled cool cakes made in small Eluru batches.',
            },
            {
              icon: Truck,
              title: `Free Delivery ≤ ${data.settings.freeDeliveryRadiusKm} km`,
              desc: `Zero delivery charges within ${data.settings.freeDeliveryRadiusKm} km of Duggirala Center, ₹${data.settings.extraKmRateInr}/km beyond.`,
            },
            {
              icon: ShieldCheck,
              title: 'Cash on Delivery Safety',
              desc: 'Order without an account and pay in cash when your fresh box arrives.',
            },
            {
              icon: Sparkles,
              title: 'Custom Cakes & Seethamma Pickles',
              desc: 'One stop for custom birthday tiers, party toppers, soft drinks, sweets, and pickles.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-white border border-[#4B1F0F]/12 shadow-xs p-5 space-y-2"
              >
                <Icon className="w-5 h-5 text-[#4B1F0F]" />
                <h3 className="font-bold text-base">{item.title}</h3>
                <p className="text-xs text-[#4B1F0F]/75 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Customer Reviews & Live Review Form */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl sm:text-3xl font-bold">{copy.reviewsTitle}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.reviews.slice(0, 4).map((r) => (
              <div
                key={r.id}
                className="rounded-2xl bg-white border border-[#4B1F0F]/12 shadow-xs p-5 space-y-2.5"
              >
                <div className="flex items-center gap-1 text-[#F5B82E]">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-[#F5B82E]" />
                  ))}
                </div>
                <p className="text-sm text-[#4B1F0F]/85 leading-relaxed">"{r.comment}"</p>
                <p className="text-xs font-semibold text-[#4B1F0F]/65">
                  {r.customerName} · {r.location}
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleReviewSubmit(e)}
            className="lg:col-span-4 rounded-2xl bg-white border border-[#4B1F0F]/12 shadow-xs p-5 space-y-3"
          >
            <h3 className="font-bold text-base">Share Your JDB Review</h3>
            <input
              required
              type="text"
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={revLoc}
                onChange={(e) => setRevLoc(e.target.value)}
                placeholder="Area in Eluru"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <select
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
              >
                <option value={5}>5 Stars</option>
                <option value={4}>4 Stars</option>
                <option value={3}>3 Stars</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="How were the cakes, puffs, or delivery?"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
            />
            {revStatus && <p className="text-xs text-emerald-800">{revStatus}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-xs font-semibold hover:bg-[#3A170B] cursor-pointer"
            >
              Post Review
            </button>
          </form>
        </div>
      </section>

      {/* 9. Location, Opening Hours & WhatsApp / Instagram Contact Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl sm:text-3xl font-bold">{copy.locationHoursTitle}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7">
            <StoreMap settings={data.settings} mode="storefront" heightClass="h-full min-h-[380px]" />
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#4B1F0F]/12 shadow-xs p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="space-y-1.5 text-sm">
                <p className="font-bold text-base">{data.settings.shopName}</p>
                <p className="text-[#4B1F0F]/80 flex items-start gap-2">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{data.settings.shopAddress}</span>
                </p>
                <p className="font-semibold text-[#4B1F0F] flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>{data.settings.openingHours} · Come directly &amp; visit our store!</span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={whatsappGreetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] text-white text-xs font-semibold hover:opacity-95"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp {data.settings.whatsappNumber}</span>
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3E6D2] text-[#4B1F0F] text-xs font-semibold hover:bg-[#F5B82E]"
                >
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </a>
                <a
                  href={data.settings.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#4B1F0F]/20 text-xs font-semibold hover:bg-[#FFF8EC]"
                >
                  <span>{copy.getDirections}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleEnquirySubmit(e)}
              className="pt-4 border-t border-[#4B1F0F]/10 space-y-2.5"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[#4B1F0F]/70">
                {copy.whatsappSectionTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  required
                  type="text"
                  value={enqName}
                  onChange={(e) => setEnqName(e.target.value)}
                  placeholder="Your name"
                  className="px-3 py-2 text-xs rounded-xl border border-[#4B1F0F]/20"
                />
                <input
                  required
                  type="tel"
                  value={enqPhone}
                  onChange={(e) => setEnqPhone(e.target.value)}
                  placeholder="Phone number"
                  className="px-3 py-2 text-xs rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <textarea
                required
                rows={2}
                value={enqMessage}
                onChange={(e) => setEnqMessage(e.target.value)}
                placeholder="Bulk party pack, pickle jar, or cake enquiry..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#4B1F0F]/20"
              />
              {enqFeedback && (
                <p className="text-xs text-emerald-800">
                  {enqFeedback.msg}{' '}
                  {enqFeedback.waUrl && (
                    <a
                      href={enqFeedback.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold"
                    >
                      Open in WhatsApp
                    </a>
                  )}
                </p>
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-xs font-semibold hover:bg-[#3A170B] cursor-pointer"
              >
                Send Enquiry
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 10. Newsletter Subscription */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-[#F3E6D2] border border-[#4B1F0F]/15 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold">{copy.newsletterTitle}</h2>
            <p className="text-xs text-[#4B1F0F]/75 mt-1">
              Sankranti sweets, cake festival combos, and fresh Seethamma pickle batches in Eluru.
            </p>
          </div>
          <form onSubmit={(e) => void handleNewsletterSubmit(e)} className="flex gap-2 w-full md:w-auto">
            <input
              required
              type="email"
              value={newsEmail}
              onChange={(e) => setNewsEmail(e.target.value)}
              placeholder="Enter your email"
              className="flex-1 md:w-64 px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold hover:bg-[#3A170B] cursor-pointer whitespace-nowrap"
            >
              {copy.subscribe}
            </button>
          </form>
        </div>
        {newsMsg && <p className="text-xs font-medium text-emerald-900 mt-2 px-2">{newsMsg}</p>}
      </section>
    </div>
  );
};

export const StoreMenuView: React.FC<{
  data: BootstrapPayload;
  lang: Lang;
  selectedCategorySlug: string;
  onSelectCategorySlug: (slug: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}> = ({
  data,
  lang,
  selectedCategorySlug,
  onSelectCategorySlug,
  onOpenProduct,
  onQuickAdd,
}) => {
  const copy = UI_COPY[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySpecials, setOnlySpecials] = useState(false);

  const catById = useMemo(
    () => Object.fromEntries(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.products.filter((p) => {
      const cat = catById[p.categoryId];
      const matchesCat =
        selectedCategorySlug === 'all' || (cat && cat.slug === selectedCategorySlug);
      const matchesSpecial = !onlySpecials || p.isTodaysSpecial;
      const matchesQuery =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTe.toLowerCase().includes(q) ||
        p.nameHi.toLowerCase().includes(q) ||
        p.descriptionEn.toLowerCase().includes(q);
      return matchesCat && matchesSpecial && matchesQuery;
    });
  }, [data.products, catById, selectedCategorySlug, onlySpecials, searchQuery]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 pb-20 space-y-6 text-[#4B1F0F]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/60">
            {copy.demoNote}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-1">Full Bakery &amp; Food Stall Menu</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#4B1F0F]/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cakes, puffs, pickles..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-white border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlySpecials((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              onlySpecials
                ? 'bg-[#F5B82E] text-[#4B1F0F] border-[#F5B82E]'
                : 'bg-white text-[#4B1F0F] border-[#4B1F0F]/20 hover:bg-[#F3E6D2]'
            }`}
          >
            Today's Specials
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onSelectCategorySlug('all')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            selectedCategorySlug === 'all'
              ? 'bg-[#4B1F0F] text-[#FFF8EC]'
              : 'bg-white border border-[#4B1F0F]/15 text-[#4B1F0F] hover:bg-[#F3E6D2]'
          }`}
        >
          All Items ({data.products.length})
        </button>
        {data.categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategorySlug(cat.slug)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              selectedCategorySlug === cat.slug
                ? 'bg-[#4B1F0F] text-[#FFF8EC]'
                : 'bg-white border border-[#4B1F0F]/15 text-[#4B1F0F] hover:bg-[#F3E6D2]'
            }`}
          >
            {getLocalizedCat(cat, lang)}
          </button>
        ))}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#4B1F0F]/12 p-10 text-center space-y-2">
          <p className="font-bold">No items match your current filter</p>
          <p className="text-xs text-[#4B1F0F]/70">Try clearing the search or choosing "All Items".</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredProducts.map((product) => {
            const firstVariant = parseVariants(product)[0];
            return (
              <ProductCard
                key={product.id}
                product={{
                  ...product,
                  priceInr: firstVariant ? firstVariant.priceInr : product.priceInr,
                }}
                category={catById[product.categoryId]}
                lang={lang}
                onOpen={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
