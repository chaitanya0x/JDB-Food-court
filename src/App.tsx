import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Cake,
  ClipboardList,
  Clock,
  ExternalLink,
  Home,
  Instagram,
  LayoutDashboard,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  INSTAGRAM_URL,
  WHATSAPP_DEFAULT_MSG,
  type AppView,
  type BootstrapPayload,
  type CartItem,
  type Lang,
  type Product,
} from './types.ts';
import { LANG_LABELS, UI_COPY } from './i18n/translations.ts';
import { SmoothCursor } from './components/MotionUI.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CustomCakeView } from './components/CustomCakeView.tsx';
import { TrackOrderView } from './components/TrackOrderView.tsx';
import { ProductDetailModal, parseVariants } from './components/ProductDetailModal.tsx';
import { AboutOwnerView } from './components/AboutOwnerView.tsx';
import { StoreMenuView, StorefrontHome } from './components/StorefrontHome.tsx';
import { apiFetch } from './lib/api.ts';

const AdminDashboard = React.lazy(() =>
  import('./components/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard })),
);

const CART_STORAGE_KEY = 'jdb_bakery_cart_v1';
const LANG_STORAGE_KEY = 'jdb_bakery_lang_v1';

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('home');
  const [lang, setLang] = useState<Lang>(() => {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'te' || saved === 'hi' ? saved : 'en';
  });
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [justAddedLabel, setJustAddedLabel] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [lastOrderCode, setLastOrderCode] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage quota errors
    }
  }, [lang]);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const fetchBootstrap = useCallback(async () => {
    setLoadError(null);
    try {
      const resp = await apiFetch('/api/bootstrap');
      const json = (await resp.json()) as BootstrapPayload & { error?: string };
      if (!resp.ok) {
        setLoadError(json.error || 'Could not load bakery catalog.');
        return;
      }
      setData(json);
    } catch {
      setLoadError('Unable to connect to JDB Bakery store server. Please retry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  const handleNavigate = useCallback((nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAddToCart = useCallback(
    (args: {
      product: Product;
      quantity: number;
      variantLabel?: string;
      unitPriceInr: number;
      cakeMessage?: string;
    }) => {
      const key = `${args.product.id}::${args.variantLabel || args.product.unitLabel}::${args.cakeMessage || ''}`;
      setCart((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          return prev.map((item) =>
            item.key === key
              ? { ...item, quantity: Math.min(args.product.stockQty, item.quantity + args.quantity) }
              : item,
          );
        }
        return [
          ...prev,
          {
            key,
            product: args.product,
            quantity: args.quantity,
            variantLabel: args.variantLabel,
            unitPriceInr: args.unitPriceInr,
            cakeMessage: args.cakeMessage,
          },
        ];
      });
      setJustAddedLabel(
        `${args.product.nameEn}${args.variantLabel ? ` (${args.variantLabel})` : ''}`,
      );
      setCartOpen(true);
    },
    [],
  );

  const handleQuickAdd = useCallback(
    (product: Product) => {
      const firstVariant = parseVariants(product)[0];
      handleAddToCart({
        product,
        quantity: 1,
        variantLabel: firstVariant?.label || product.unitLabel,
        unitPriceInr: firstVariant?.priceInr ?? product.priceInr,
      });
    },
    [handleAddToCart],
  );

  const handleUpdateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const handleRemoveCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const catById = useMemo(
    () => (data ? Object.fromEntries(data.categories.map((c) => [c.id, c])) : {}),
    [data],
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const copy = UI_COPY[lang];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFF8EC] text-[#4B1F0F] flex flex-col items-center justify-center p-6 gap-4">
        <motion.img
          src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.56.41_PM_76cfc7fb.jpeg"
          alt="JDB Bakery Logo"
          animate={{ scale: [0.96, 1.04, 0.96] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          className="w-20 h-20 rounded-full object-cover border-2 border-[#F5B82E] shadow-lg"
        />
        <div className="text-center space-y-1">
          <p className="font-display text-2xl font-bold">JDB Bakery and Food Stall</p>
          <p className="text-xs text-[#4B1F0F]/70">Preparing fresh Eluru menu...</p>
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-[#FFF8EC] text-[#4B1F0F] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border border-[#4B1F0F]/15 p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-700 mx-auto" />
          <h1 className="text-2xl font-bold">Store Temporarily Unavailable</h1>
          <p className="text-sm text-[#4B1F0F]/75">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void fetchBootstrap();
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Loading Store</span>
          </button>
        </div>
      </div>
    );
  }

  const whatsappClean = data.settings.whatsappNumber.replace(/[^\d]/g, '');
  const whatsappGreetingUrl = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    WHATSAPP_DEFAULT_MSG,
  )}`;

  const topNavItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: copy.navHome, icon: <Home className="w-3.5 h-3.5" /> },
    { id: 'menu', label: copy.navMenu, icon: <UtensilsCrossed className="w-3.5 h-3.5" /> },
    { id: 'custom-cakes', label: copy.navCustomCakes, icon: <Cake className="w-3.5 h-3.5" /> },
    { id: 'track', label: copy.navTrack, icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'about', label: copy.navAbout, icon: <Store className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FFF8EC] text-[#4B1F0F] flex flex-col overflow-x-clip">
      <SmoothCursor />

      {quotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3 no-print"
        >
          <div className="flex items-center gap-2 max-w-5xl mx-auto">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-800" />
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold"
              >
                maps developer site
              </a>{' '}
              to configure a billing-enabled Google Maps API key, then configure it in Settings &gt;
              Secrets.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuotaExceeded(false)}
            className="p-1 rounded hover:bg-amber-200 cursor-pointer shrink-0"
            aria-label="Dismiss quota warning"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Store Info & Language Bar */}
      {showAnnouncement && (
        <div className="bg-[#4B1F0F] text-[#FFF8EC] text-xs px-4 py-2 no-print">
          <div className="max-w-7xl mx-auto w-full flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              <Clock className="w-3.5 h-3.5 text-[#F5B82E] shrink-0" />
              <span className="truncate">{data.settings.announcementText}</span>
            </span>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <div
                className="flex items-center gap-0.5 bg-white/10 rounded-lg p-0.5"
                role="group"
                aria-label="Language switcher"
              >
                {(['en', 'te', 'hi'] as Lang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      lang === code
                        ? 'bg-[#F5B82E] text-[#4B1F0F]'
                        : 'text-[#FFF8EC]/80 hover:text-white'
                    }`}
                  >
                    {LANG_LABELS[code]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowAnnouncement(false)}
                className="text-[#FFF8EC]/70 hover:text-white cursor-pointer"
                aria-label="Dismiss announcement"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Sticky Header with Menu Tab & Primary Navigation at the TOP */}
      <header className="sticky top-0 z-30 bg-[#FFF8EC]/95 backdrop-blur-md border-b border-[#4B1F0F]/12 shadow-2xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Logo + Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.56.41_PM_76cfc7fb.jpeg"
              alt="JDB Bakery Logo"
              className="w-10 h-10 rounded-full object-cover border-2 border-[#F5B82E]"
            />
            <div className="text-left">
              <span className="font-display font-bold text-lg text-[#4B1F0F] block leading-none">
                JDB Bakery
              </span>
              <span className="text-[10px] font-semibold text-[#4B1F0F]/65 tracking-wide">
                Taste the Happiness!
              </span>
            </div>
          </button>

          {/* Zone 2: Primary Top Navigation Tabs (Menu prominently on top) */}
          <nav
            aria-label="Primary top navigation"
            className="hidden lg:flex items-center gap-1 text-sm font-medium"
          >
            {topNavItems.map((nav) => {
              const active = view === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => handleNavigate(nav.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#4B1F0F] text-[#FFF8EC] font-semibold'
                      : nav.id === 'menu'
                      ? 'bg-[#F5B82E]/25 text-[#4B1F0F] font-semibold hover:bg-[#F5B82E]/45'
                      : 'text-[#4B1F0F]/85 hover:text-[#4B1F0F] hover:bg-[#F3E6D2]/60'
                  }`}
                >
                  {nav.icon}
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Admin Portal + Pop-in Cart CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                view === 'admin'
                  ? 'bg-[#4B1F0F] text-[#FFF8EC] border-[#4B1F0F]'
                  : 'border-[#4B1F0F]/15 bg-white text-[#4B1F0F] hover:bg-[#F3E6D2]'
              }`}
              title="Admin Console"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{copy.adminPortal}</span>
            </button>
            <motion.button
              type="button"
              key={cartCount}
              initial={{ scale: cartCount > 0 ? 1.08 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-xs sm:text-sm font-semibold hover:bg-[#3A170B] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <ShoppingBag className="w-4 h-4 text-[#F5B82E]" />
              <span>
                {copy.cart} ({cartCount})
              </span>
            </motion.button>
          </div>
        </div>

        {/* Mobile/Tablet Top Tab Strip — Keeps Menu & Nav strictly at the TOP */}
        <div className="lg:hidden border-t border-[#4B1F0F]/10 bg-white/80 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto">
          {topNavItems.map((nav) => {
            const active = view === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => handleNavigate(nav.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#4B1F0F] text-[#FFF8EC]'
                    : nav.id === 'menu'
                    ? 'bg-[#F5B82E]/30 text-[#4B1F0F]'
                    : 'text-[#4B1F0F]/80 hover:bg-[#F3E6D2]'
                }`}
              >
                {nav.icon}
                <span>{nav.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNavigate('admin')}
            className={`sm:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              view === 'admin' ? 'bg-[#4B1F0F] text-[#FFF8EC]' : 'text-[#4B1F0F]/80'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>{copy.adminPortal}</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {view === 'home' && (
              <StorefrontHome
                data={data}
                lang={lang}
                onNavigate={handleNavigate}
                selectedCategorySlug={selectedCategorySlug}
                onSelectCategorySlug={setSelectedCategorySlug}
                onOpenProduct={setSelectedProduct}
                onQuickAdd={handleQuickAdd}
                onReviewPosted={fetchBootstrap}
              />
            )}

            {view === 'menu' && (
              <StoreMenuView
                data={data}
                lang={lang}
                selectedCategorySlug={selectedCategorySlug}
                onSelectCategorySlug={setSelectedCategorySlug}
                onOpenProduct={setSelectedProduct}
                onQuickAdd={handleQuickAdd}
              />
            )}

            {view === 'custom-cakes' && (
              <CustomCakeView settings={data.settings} lang={lang} />
            )}

            {view === 'track' && (
              <TrackOrderView
                initialOrderCode={lastOrderCode}
                settings={data.settings}
                lang={lang}
              />
            )}

            {view === 'about' && <AboutOwnerView settings={data.settings} lang={lang} />}

            {view === 'admin' && (
              <React.Suspense
                fallback={
                  <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-[#4B1F0F]/70">
                    Loading Admin Console...
                  </div>
                }
              >
                <AdminDashboard
                  onStoreUpdated={fetchBootstrap}
                  integrations={data.integrations}
                />
              </React.Suspense>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-[#4B1F0F] text-[#FFF8EC] pt-12 pb-12 border-t border-[#F5B82E]/20 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.56.41_PM_76cfc7fb.jpeg"
                alt="JDB Bakery Logo"
                className="w-10 h-10 rounded-full object-cover border border-[#F5B82E]"
              />
              <div>
                <p className="font-display font-bold text-base">{data.settings.shopName}</p>
                <p className="text-xs text-[#F5B82E]">{data.settings.tagline}</p>
              </div>
            </div>
            <p className="text-xs text-[#F3E6D2]/85 leading-relaxed">
              Proprietor: <strong>{data.settings.ownerName}</strong>. {data.settings.shopAddress}.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={whatsappGreetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{data.settings.whatsappNumber}</span>
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-[#FFF8EC] text-xs font-semibold hover:bg-white/20"
              >
                <Instagram className="w-3.5 h-3.5 text-[#F5B82E]" />
                <span>@jdb_foodcourt</span>
              </a>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#F5B82E]">Storefront</p>
            <div className="flex flex-col items-start gap-1.5 text-[#F3E6D2]/85">
              <button
                type="button"
                onClick={() => handleNavigate('menu')}
                className="hover:text-white cursor-pointer"
              >
                {copy.navMenu}
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('custom-cakes')}
                className="hover:text-white cursor-pointer"
              >
                {copy.navCustomCakes}
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('track')}
                className="hover:text-white cursor-pointer"
              >
                {copy.navTrack}
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('about')}
                className="hover:text-white cursor-pointer"
              >
                {copy.meetOwnerTitle}
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#F5B82E]">Delivery &amp; Admin</p>
            <div className="flex flex-col items-start gap-1.5 text-[#F3E6D2]/85">
              <span>{copy.codOnlyBadge}</span>
              <span>{copy.freeDeliveryRule}</span>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="inline-flex items-center gap-1.5 text-[#FFF8EC] hover:text-[#F5B82E] cursor-pointer pt-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{copy.adminPortal}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#F5B82E]">Visit Our Store</p>
            <p className="text-[#FFF8EC] font-semibold">{data.settings.openingHours}</p>
            <p className="text-[#F3E6D2]/85">Come directly &amp; visit our store at Duggirala Center, Eluru!</p>
            <p className="text-[#F3E6D2]/85">{copy.codOnlyBadge}</p>
            <p className="text-[#F3E6D2]/85">{copy.freeDeliveryRule}</p>
            <a
              href={data.settings.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#F5B82E] underline pt-1"
            >
              <span>{copy.getDirections}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Quick Button */}
      <a
        href={whatsappGreetingUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Order or chat on WhatsApp"
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#25D366] text-white text-xs font-bold shadow-lg hover:scale-105 transition-transform no-print"
      >
        <MessageCircle className="w-4 h-4" />
        <span className="hidden sm:inline">WhatsApp {data.settings.whatsappNumber}</span>
      </a>

      <ProductDetailModal
        product={selectedProduct}
        category={selectedProduct ? catById[selectedProduct.categoryId] : undefined}
        lang={lang}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => {
          setCartOpen(false);
          setJustAddedLabel(null);
        }}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveCart}
        onClearCart={() => setCart([])}
        settings={data.settings}
        lang={lang}
        justAddedLabel={justAddedLabel}
        onOrderSuccess={(code) => {
          setLastOrderCode(code);
          void fetchBootstrap();
          handleNavigate('track');
        }}
      />
    </div>
  );
}
