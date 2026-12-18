import React, { useCallback, useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  Check,
  Download,
  ImagePlus,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import type {
  BusinessSettings,
  Category,
  CustomCakeBooking,
  OrderRecord,
  Product,
  Promotion,
} from '../types.ts';
import { LayeredSvgStudio } from './LayeredSvgStudio.tsx';

interface AdminOverview {
  kpis: {
    totalRevenue: number;
    todaysSales: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    lowStockCount: number;
  };
  orders: OrderRecord[];
  products: Product[];
  categories: Category[];
  customBookings: CustomCakeBooking[];
  stockMovements: Array<{
    id: number;
    productId: number;
    changeQty: number;
    previousQty: number;
    newQty: number;
    reason: string;
    performedBy: string;
    createdAt: string;
  }>;
  coupons: Array<{
    id: number;
    code: string;
    discountType: string;
    discountValue: number;
    minOrderInr: number;
    isActive: boolean;
  }>;
  promotions: Promotion[];
  enquiries: Array<{
    id: number;
    name: string;
    phone: string;
    email: string;
    subject: string;
    message: string;
    createdAt: string;
  }>;
  users: Array<{ id: number; email: string; name: string; role: string; createdAt: string }>;
  notificationsLog: Array<{
    id: number;
    channel: string;
    recipient: string;
    eventType: string;
    referenceCode: string;
    status: string;
    details: string;
    createdAt: string;
  }>;
  settings: BusinessSettings;
}

type AdminTab = 'overview' | 'orders' | 'products' | 'custom-cakes' | 'promotions' | 'customers' | 'settings';

interface StockDraft {
  priceInr: number;
  stockQty: number;
  lowStockThreshold: number;
  isAvailable: boolean;
  imageUrl: string;
}

const compressImageFile = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, WebP, or GIF).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in browser canvas.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        if (compressed.length > 1_900_000) {
          reject(new Error('Image is still too large after compression. Please choose a smaller photo.'));
          return;
        }
        resolve(compressed);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });

export const AdminDashboard: React.FC<{
  onStoreUpdated: () => Promise<void>;
  integrations: {
    whatsappCloudConfigured: boolean;
    resendConfigured: boolean;
    mapsConfigured: boolean;
  };
}> = ({ onStoreUpdated, integrations }) => {
  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  // New Product Form
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<number>(1);
  const [newProdPrice, setNewProdPrice] = useState('150');
  const [newProdUnit, setNewProdUnit] = useState('½ kg');
  const [newProdStock, setNewProdStock] = useState('20');
  const [newProdImg, setNewProdImg] = useState(
    '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
  );

  // New Promotion & Layered SVG
  const [promoTitle, setPromoTitle] = useState('');
  const [promoSubtitle, setPromoSubtitle] = useState('');
  const [promoBadge, setPromoBadge] = useState('Festival Offer');
  const [promoSvg, setPromoSvg] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponValue, setCouponValue] = useState('10');

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<BusinessSettings | null>(null);

  // Bulk Stock & Photo Upload State
  const [invSearch, setInvSearch] = useState('');
  const [invCategoryFilter, setInvCategoryFilter] = useState<number | 'all'>('all');
  const [stockDrafts, setStockDrafts] = useState<Record<number, StockDraft>>({});
  const [savingBulkStock, setSavingBulkStock] = useState(false);
  const [uploadingImgFor, setUploadingImgFor] = useState<number | 'new' | 'edit' | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [savingEditProduct, setSavingEditProduct] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setFbUser(u);
    });
  }, []);

  const loadOverview = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setAuthError(null);
    try {
      const resp = await authFetch('/api/admin/overview');
      const json = (await resp.json()) as AdminOverview & { error?: string };
      if (!resp.ok) {
        setAuthError(json.error || 'Admin authorization required.');
        setData(null);
        return;
      }
      setData(json);
      setSettingsDraft(json.settings);
      const nextDrafts: Record<number, StockDraft> = {};
      for (const p of json.products) {
        nextDrafts[p.id] = {
          priceInr: p.priceInr,
          stockQty: p.stockQty,
          lowStockThreshold: p.lowStockThreshold,
          isAvailable: p.isAvailable,
          imageUrl: p.imageUrl,
        };
      }
      setStockDrafts(nextDrafts);
      if (json.categories.length > 0) {
        setNewProdCategory((prev) => prev || json.categories[0].id);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to verify admin sign-in.');
    } finally {
      setLoading(false);
    }
  }, []);

  const isAuthorizedAdminEmail =
    Boolean(fbUser?.email) && fbUser!.email!.trim().toLowerCase() === 'swamik225225@gmail.com';

  useEffect(() => {
    if (fbUser && isAuthorizedAdminEmail) {
      void loadOverview();
    } else {
      setData(null);
      if (fbUser && !isAuthorizedAdminEmail) {
        setAuthError(
          'Access Denied: The admin dashboard is strictly restricted to swamik225225@gmail.com.',
        );
      } else {
        setAuthError(null);
      }
    }
  }, [fbUser, isAuthorizedAdminEmail, loadOverview]);

  const handleOrderStatus = async (orderId: number, status: string) => {
    setActionMsg(null);
    const resp = await authFetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (resp.ok) {
      setActionMsg(`Order updated to ${status.replace(/_/g, ' ')}.`);
      await loadOverview();
      await onStoreUpdated();
    }
  };

  const handleUploadProductPhoto = async (file: File | undefined, target: number | 'new' | 'edit') => {
    if (!file) return;
    setUploadingImgFor(target);
    setActionMsg(null);
    try {
      const compressed = await compressImageFile(file);
      if (target === 'new') {
        setNewProdImg(compressed);
        setActionMsg('Photo attached to new product form.');
      } else if (target === 'edit') {
        setEditingProduct((prev) => (prev ? { ...prev, imageUrl: compressed } : null));
        setActionMsg('Photo updated in product editor. Click Save Changes to apply.');
      } else {
        setStockDrafts((prev) => {
          const cur = prev[target];
          if (!cur) return prev;
          return { ...prev, [target]: { ...cur, imageUrl: compressed } };
        });
        setActionMsg('Photo staged in inventory table. Click "Save All Stock Changes" to publish.');
      }
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Could not process selected photo.');
    } finally {
      setUploadingImgFor(null);
    }
  };

  const updateStockDraft = (productId: number, patch: Partial<StockDraft>) => {
    setStockDrafts((prev) => {
      const cur = prev[productId];
      if (!cur) return prev;
      return { ...prev, [productId]: { ...cur, ...patch } };
    });
  };

  const handleRestockAllLow = () => {
    if (!data) return;
    let bumped = 0;
    setStockDrafts((prev) => {
      const next = { ...prev };
      for (const p of data.products) {
        const cur = next[p.id];
        if (!cur) continue;
        if (cur.stockQty <= cur.lowStockThreshold) {
          next[p.id] = {
            ...cur,
            stockQty: cur.lowStockThreshold + 15,
            isAvailable: true,
          };
          bumped += 1;
        }
      }
      return next;
    });
    setActionMsg(
      bumped > 0
        ? `Staged restock (+15 above alert) for ${bumped} low-stock item(s). Click "Save All Stock Changes" to confirm.`
        : 'All items are currently above their low-stock alert threshold.',
    );
  };

  const handleSaveAllStock = async () => {
    if (!data) return;
    const updates = data.products
      .map((p) => {
        const d = stockDrafts[p.id];
        if (!d) return null;
        const changed =
          d.priceInr !== p.priceInr ||
          d.stockQty !== p.stockQty ||
          d.lowStockThreshold !== p.lowStockThreshold ||
          d.isAvailable !== p.isAvailable ||
          d.imageUrl !== p.imageUrl;
        if (!changed) return null;
        return {
          id: p.id,
          stockQty: Math.max(0, Math.floor(Number(d.stockQty) || 0)),
          priceInr: Math.max(1, Math.round(Number(d.priceInr) || p.priceInr)),
          lowStockThreshold: Math.max(1, Math.floor(Number(d.lowStockThreshold) || 1)),
          isAvailable: d.isAvailable,
          ...(d.imageUrl !== p.imageUrl ? { imageUrl: d.imageUrl } : {}),
        };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);

    if (updates.length === 0) {
      setActionMsg('No stock or photo changes to save.');
      return;
    }

    setSavingBulkStock(true);
    setActionMsg(null);
    try {
      const resp = await authFetch('/api/admin/products/bulk-stock', {
        method: 'POST',
        body: JSON.stringify({ updates }),
      });
      const json = (await resp.json()) as { updatedCount?: number; error?: string };
      if (!resp.ok) {
        setActionMsg(json.error || 'Failed to save stock updates.');
        return;
      }
      setActionMsg(`Saved updates for ${json.updatedCount ?? updates.length} product(s) to live store.`);
      await loadOverview();
      await onStoreUpdated();
    } finally {
      setSavingBulkStock(false);
    }
  };

  const handleSaveEditedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEditProduct(true);
    setActionMsg(null);
    try {
      const resp = await authFetch(`/api/admin/products/${editingProduct.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          categoryId: editingProduct.categoryId,
          nameEn: editingProduct.nameEn,
          nameTe: editingProduct.nameTe,
          nameHi: editingProduct.nameHi,
          descriptionEn: editingProduct.descriptionEn,
          descriptionTe: editingProduct.descriptionTe,
          descriptionHi: editingProduct.descriptionHi,
          priceInr: editingProduct.priceInr,
          unitLabel: editingProduct.unitLabel,
          stockQty: editingProduct.stockQty,
          lowStockThreshold: editingProduct.lowStockThreshold,
          imageUrl: editingProduct.imageUrl,
          isAvailable: editingProduct.isAvailable,
          isFeatured: editingProduct.isFeatured,
          isTodaysSpecial: editingProduct.isTodaysSpecial,
        }),
      });
      const json = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        setActionMsg(json.error || 'Failed to update product details.');
        return;
      }
      setActionMsg(`Updated "${editingProduct.nameEn}" successfully.`);
      setEditingProduct(null);
      await loadOverview();
      await onStoreUpdated();
    } finally {
      setSavingEditProduct(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const resp = await authFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({
        categoryId: newProdCategory,
        nameEn: newProdName,
        priceInr: Number(newProdPrice),
        unitLabel: newProdUnit,
        stockQty: Number(newProdStock),
        imageUrl: newProdImg,
        isAvailable: true,
      }),
    });
    if (resp.ok) {
      setNewProdName('');
      setActionMsg('New product added to storefront.');
      await loadOverview();
      await onStoreUpdated();
    } else {
      const json = (await resp.json()) as { error?: string };
      setActionMsg(json.error || 'Failed to create product.');
    }
  };

  const handleExportOrdersCsv = () => {
    if (!data) return;
    const rows = [
      ['OrderCode', 'Customer', 'Phone', 'DeliveryType', 'DistanceKm', 'Subtotal', 'GST', 'DeliveryFee', 'TotalINR', 'Status', 'Date'],
      ...data.orders.map((o) => [
        o.orderCode,
        `"${o.customerName}"`,
        o.customerPhone,
        o.deliveryType,
        o.distanceKm,
        o.subtotalInr,
        o.gstInr,
        o.deliveryFeeInr,
        o.totalInr,
        o.status,
        new Date(o.createdAt).toISOString(),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jdb-bakery-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!fbUser) {
    return (
      <section className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-8 text-center space-y-4">
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.56.41_PM_76cfc7fb.jpeg"
            alt="JDB Bakery Logo"
            className="w-16 h-16 rounded-full mx-auto object-cover border border-[#F5B82E]"
          />
          <h1 className="text-2xl font-bold text-[#4B1F0F]">Owner & Store Admin Console</h1>
          <p className="text-sm text-[#4B1F0F]/75">
            Sign in with your authorized Google account to manage orders, inventory, custom cake
            quotations, promotions, and shop settings.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] font-semibold text-sm hover:bg-[#3A170B] cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Google</span>
          </button>
        </div>
      </section>
    );
  }

  if (loading && !data) {
    return (
      <section className="max-w-6xl mx-auto px-4 py-12 text-center text-sm text-[#4B1F0F]/70">
        Verifying admin access and loading store dashboard...
      </section>
    );
  }

  if (!isAuthorizedAdminEmail || authError || !data) {
    return (
      <section className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-2xl border border-red-200 bg-white p-6 space-y-4 text-center">
          <AlertTriangle className="w-8 h-8 text-red-700 mx-auto" />
          <h2 className="text-xl font-bold text-[#4B1F0F]">Access Denied</h2>
          <p className="text-sm text-[#4B1F0F]/80">
            {authError ||
              'Access Denied: Admin dashboard is strictly restricted to swamik225225@gmail.com.'}
          </p>
          <p className="text-xs text-[#4B1F0F]/60">Signed in as: {fbUser.email}</p>
          <button
            type="button"
            onClick={() => void logOut()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#4B1F0F]/20 text-sm font-medium hover:bg-[#FFF8EC] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out &amp; Switch Account</span>
          </button>
        </div>
      </section>
    );
  }

  const filteredOrders = data.orders.filter((o) => {
    const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      o.orderCode.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerPhone.includes(q);
    return matchesStatus && matchesQuery;
  });

  const lowStockProducts = data.products.filter((p) => p.stockQty <= p.lowStockThreshold);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4B1F0F]/10 pb-4 no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4B1F0F]/60">
            JDB Store Operations · {fbUser.email}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#4B1F0F]">Bakery Admin Console</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#4B1F0F]/20 bg-white text-xs font-semibold hover:bg-[#F3E6D2] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void logOut()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#4B1F0F]/20 bg-white text-xs font-semibold hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
        {(
          [
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'orders', label: `Orders (${data.orders.length})`, icon: ShoppingCart },
            { id: 'products', label: `Inventory (${data.products.length})`, icon: Package },
            { id: 'custom-cakes', label: `Custom Cakes (${data.customBookings.length})`, icon: Sparkles },
            { id: 'promotions', label: 'Promotions & SVG', icon: Plus },
            { id: 'customers', label: 'Customers & Alerts', icon: Users },
            { id: 'settings', label: 'Store Settings', icon: Settings },
          ] as Array<{ id: AdminTab; label: string; icon: React.FC<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#4B1F0F] text-[#FFF8EC]'
                  : 'bg-white border border-[#4B1F0F]/15 text-[#4B1F0F] hover:bg-[#F3E6D2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {actionMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-900 no-print">
          {actionMsg}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Revenue', val: `₹${data.kpis.totalRevenue}` },
              { label: "Today's Sales", val: `₹${data.kpis.todaysSales}` },
              { label: 'Pending Orders', val: String(data.kpis.pendingOrders) },
              { label: 'Completed Orders', val: String(data.kpis.completedOrders) },
              { label: 'Total Orders', val: String(data.kpis.totalOrders) },
              { label: 'Cancelled Orders', val: String(data.kpis.cancelledOrders) },
              { label: 'Total Customers', val: String(data.kpis.totalCustomers) },
              { label: 'Low-Stock Alerts', val: String(data.kpis.lowStockCount) },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-[#4B1F0F]/12 bg-white p-4 space-y-1"
              >
                <p className="text-xs text-[#4B1F0F]/65 font-medium">{kpi.label}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#4B1F0F]">{kpi.val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#4B1F0F]/12 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Low-Stock Products</h2>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await authFetch('/api/admin/send-daily-summary', { method: 'POST' });
                    if (r.ok) setActionMsg('Daily summary check logged / dispatched.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3E6D2] text-xs font-semibold cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Send Daily Sales Email</span>
                </button>
              </div>
              {lowStockProducts.length === 0 ? (
                <p className="text-sm text-[#4B1F0F]/70">All products are comfortably stocked.</p>
              ) : (
                <div className="divide-y divide-[#4B1F0F]/10 text-sm">
                  {lowStockProducts.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between">
                      <span>{p.nameEn}</span>
                      <span className="font-mono font-semibold text-amber-800">
                        {p.stockQty} left (min {p.lowStockThreshold})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#4B1F0F]/12 bg-white p-5 space-y-3">
              <h2 className="text-lg font-bold">Integration Readiness</h2>
              <div className="divide-y divide-[#4B1F0F]/10 text-sm">
                <div className="py-2.5 flex justify-between">
                  <span>PostgreSQL Database (Cloud SQL)</span>
                  <span className="font-semibold text-emerald-700">Connected</span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>Google Maps Platform</span>
                  <span className="font-semibold">
                    {integrations.mapsConfigured ? 'Configured' : 'Link Fallback'}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>WhatsApp Business Cloud API</span>
                  <span className="font-semibold">
                    {integrations.whatsappCloudConfigured
                      ? 'Automated API Active'
                      : 'Click-to-Chat Fallback Active'}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span>Resend Email Service</span>
                  <span className="font-semibold">
                    {integrations.resendConfigured ? 'Configured' : 'Awaiting RESEND_API_KEY'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ID, customer, phone..."
                className="px-3.5 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
              />
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3.5 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="order_received">Order Received</option>
                <option value="order_confirmed">Order Confirmed</option>
                <option value="preparing">Preparing</option>
                <option value="ready_out_for_delivery">Ready / Out for Delivery</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV Report</span>
            </button>
          </div>

          {invoiceOrder && (
            <div className="rounded-2xl border-2 border-[#4B1F0F] bg-white p-6 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-bold">{data.settings.shopName} — Invoice</h3>
                  <p className="text-xs text-[#4B1F0F]/70">{data.settings.shopAddress}</p>
                </div>
                <div className="flex gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#4B1F0F] text-white text-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceOrder(null)}
                    className="px-3 py-1.5 rounded-lg border text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
              <div className="text-xs grid grid-cols-2 gap-2 pt-2 border-t border-[#4B1F0F]/10">
                <p>Order: <strong className="font-mono">{invoiceOrder.orderCode}</strong></p>
                <p>Payment: <strong>Cash on Delivery</strong></p>
                <p>Customer: {invoiceOrder.customerName} ({invoiceOrder.customerPhone})</p>
                <p>Delivery: {invoiceOrder.deliveryAddress || 'Store Pickup'}</p>
              </div>
              <div className="divide-y divide-[#4B1F0F]/10 text-xs pt-2">
                {(invoiceOrder.items || []).map((it) => (
                  <div key={it.id} className="py-1.5 flex justify-between">
                    <span>{it.productName} × {it.quantity}</span>
                    <span className="font-mono">₹{it.lineTotalInr}</span>
                  </div>
                ))}
              </div>
              <div className="text-sm font-bold flex justify-between pt-2 border-t border-[#4B1F0F]/15">
                <span>Grand Total (COD)</span>
                <span className="font-mono">₹{invoiceOrder.totalInr}</span>
              </div>
            </div>
          )}

          <div className="space-y-3 no-print">
            {filteredOrders.length === 0 ? (
              <div className="rounded-2xl border border-[#4B1F0F]/12 bg-white p-8 text-center text-sm text-[#4B1F0F]/65">
                No orders match your filter yet.
              </div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[#4B1F0F]/12 bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono font-bold text-base">{order.orderCode}</span>
                      <span className="mx-2 text-[#4B1F0F]/40">·</span>
                      <span className="text-sm font-semibold">{order.customerName}</span>
                      <span className="mx-2 text-[#4B1F0F]/40">·</span>
                      <span className="text-xs font-mono">{order.customerPhone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold tabular-nums">₹{order.totalInr} COD</span>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#4B1F0F]/20 text-xs hover:bg-[#FFF8EC] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#4B1F0F]/75">
                    {order.deliveryType === 'pickup'
                      ? 'Store Pickup'
                      : `Delivery (${order.distanceKm} km, Fee ₹${order.deliveryFeeInr}) · ${order.deliveryAddress}`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#4B1F0F]/10">
                    <select
                      value={order.status}
                      onChange={(e) => void handleOrderStatus(order.id, e.target.value)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#4B1F0F]/20 bg-[#FFF8EC]"
                    >
                      <option value="order_received">Order Received</option>
                      <option value="order_confirmed">Order Confirmed</option>
                      <option value="preparing">Preparing</option>
                      <option value="ready_out_for_delivery">Ready / Out for Delivery</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled (Restore Stock)</option>
                    </select>
                    <a
                      href={`https://wa.me/${order.customerPhone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                        `Hello ${order.customerName}, update for JDB Bakery Order ${order.orderCode}: Status is ${order.status.replace(/_/g, ' ')}.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Customer</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'products' && (() => {
        const modifiedCount = data.products.filter((p) => {
          const d = stockDrafts[p.id];
          if (!d) return false;
          return (
            d.priceInr !== p.priceInr ||
            d.stockQty !== p.stockQty ||
            d.lowStockThreshold !== p.lowStockThreshold ||
            d.isAvailable !== p.isAvailable ||
            d.imageUrl !== p.imageUrl
          );
        }).length;

        const filteredProducts = data.products.filter((p) => {
          const matchesCat = invCategoryFilter === 'all' || p.categoryId === invCategoryFilter;
          const q = invSearch.trim().toLowerCase();
          const matchesQuery =
            !q ||
            p.nameEn.toLowerCase().includes(q) ||
            p.unitLabel.toLowerCase().includes(q);
          return matchesCat && matchesQuery;
        });

        return (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleAddProduct(e)}
            className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#4B1F0F]">Add New Bakery Product</h2>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
              <input
                required
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="Product name"
                className="sm:col-span-2 px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <select
                value={newProdCategory}
                onChange={(e) => setNewProdCategory(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
              >
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                min={1}
                value={newProdPrice}
                onChange={(e) => setNewProdPrice(e.target.value)}
                placeholder="Price ₹"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <input
                value={newProdUnit}
                onChange={(e) => setNewProdUnit(e.target.value)}
                placeholder="Unit (e.g. ½ kg)"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <input
                required
                type="number"
                min={0}
                value={newProdStock}
                onChange={(e) => setNewProdStock(e.target.value)}
                placeholder="Stock"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <img
                src={newProdImg}
                alt="New product preview"
                className="w-12 h-12 rounded-xl object-cover border border-[#4B1F0F]/20 bg-[#FFF8EC]"
              />
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F3E6D2] text-[#4B1F0F] text-xs font-bold hover:bg-[#F5B82E]/40 cursor-pointer border border-[#4B1F0F]/15">
                <ImagePlus className="w-4 h-4" />
                <span>
                  {uploadingImgFor === 'new' ? 'Processing Photo...' : 'Upload Photo (Phone / Local)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleUploadProductPhoto(file, 'new');
                  }}
                />
              </label>
              <input
                value={newProdImg.startsWith('data:image/') ? '' : newProdImg}
                onChange={(e) => setNewProdImg(e.target.value)}
                placeholder={
                  newProdImg.startsWith('data:image/')
                    ? 'Uploaded local photo attached (or paste image URL)'
                    : 'Or paste Image URL'
                }
                className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-xl border border-[#4B1F0F]/20"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold cursor-pointer hover:bg-[#3A170B]"
              >
                Create Product
              </button>
            </div>
          </form>

          {/* Bulk Entire Stock Control Bar */}
          <div className="md:sticky md:top-16 z-20 rounded-2xl border border-[#4B1F0F]/20 bg-[#FFF8EC] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-4 h-4 text-[#4B1F0F]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Search product or unit..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#4B1F0F]/20 bg-white"
                />
              </div>
              <select
                value={invCategoryFilter}
                onChange={(e) =>
                  setInvCategoryFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="px-3 py-2 text-xs rounded-xl border border-[#4B1F0F]/20 bg-white"
              >
                <option value="all">All Categories ({data.products.length})</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRestockAllLow}
                className="px-3.5 py-2 rounded-xl border border-[#4B1F0F]/20 bg-white text-xs font-semibold text-[#4B1F0F] hover:bg-[#F3E6D2] cursor-pointer"
              >
                Restock Low Items (+15)
              </button>
              <button
                type="button"
                disabled={modifiedCount === 0 || savingBulkStock}
                onClick={() => void handleSaveAllStock()}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  modifiedCount > 0
                    ? 'bg-[#4B1F0F] text-[#FFF8EC] hover:bg-[#3A170B]'
                    : 'bg-[#4B1F0F]/20 text-[#4B1F0F]/50 cursor-not-allowed'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingBulkStock
                    ? 'Saving All Changes...'
                    : modifiedCount > 0
                      ? `Save All Stock Changes (${modifiedCount})`
                      : 'All Stock Synced'}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FFF8EC] border-b border-[#4B1F0F]/10 text-xs uppercase text-[#4B1F0F]/70">
                <tr>
                  <th className="px-4 py-3">Product &amp; Photo</th>
                  <th className="px-4 py-3">Price (₹)</th>
                  <th className="px-4 py-3">Stock Qty</th>
                  <th className="px-4 py-3">Low Alert</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4B1F0F]/10">
                {filteredProducts.map((p) => {
                  const draft = stockDrafts[p.id] ?? {
                    priceInr: p.priceInr,
                    stockQty: p.stockQty,
                    lowStockThreshold: p.lowStockThreshold,
                    isAvailable: p.isAvailable,
                    imageUrl: p.imageUrl,
                  };
                  const isDirty =
                    draft.priceInr !== p.priceInr ||
                    draft.stockQty !== p.stockQty ||
                    draft.lowStockThreshold !== p.lowStockThreshold ||
                    draft.isAvailable !== p.isAvailable ||
                    draft.imageUrl !== p.imageUrl;
                  const isLow = draft.stockQty <= draft.lowStockThreshold;

                  return (
                    <tr key={p.id} className={isDirty ? 'bg-[#F5B82E]/10' : undefined}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-[230px]">
                          <div className="relative shrink-0">
                            <img
                              src={draft.imageUrl}
                              alt={p.nameEn}
                              className="w-12 h-12 rounded-xl object-cover border border-[#4B1F0F]/15 bg-[#FFF8EC]"
                            />
                            <label
                              title="Upload photo from phone or local storage"
                              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#4B1F0F] text-[#FFF8EC] flex items-center justify-center shadow cursor-pointer hover:bg-[#3A170B]"
                            >
                              <Camera className="w-3 h-3" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleUploadProductPhoto(file, p.id);
                                }}
                              />
                            </label>
                          </div>
                          <div>
                            <p className="font-semibold text-[#4B1F0F]">{p.nameEn}</p>
                            <p className="text-xs text-[#4B1F0F]/60">
                              {p.unitLabel}
                              {isLow ? ' · Low Stock' : ''}
                              {isDirty ? ' · Unsaved' : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={1}
                          value={draft.priceInr}
                          onChange={(e) =>
                            updateStockDraft(p.id, {
                              priceInr: Math.max(1, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 px-2 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-[#4B1F0F]/20 bg-white"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={draft.stockQty}
                            onChange={(e) =>
                              updateStockDraft(p.id, {
                                stockQty: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className={`w-16 px-2 py-1.5 text-sm font-mono font-semibold tabular-nums rounded-lg border bg-white ${
                              isLow ? 'border-amber-500 text-amber-900' : 'border-[#4B1F0F]/20'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateStockDraft(p.id, {
                                stockQty: Math.max(0, draft.stockQty - 1),
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-[#F3E6D2] text-xs font-semibold cursor-pointer hover:bg-[#F5B82E]/40"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateStockDraft(p.id, { stockQty: draft.stockQty + 5 })
                            }
                            className="px-2 py-1 rounded-lg bg-[#F3E6D2] text-xs font-semibold cursor-pointer hover:bg-[#F5B82E]/40"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateStockDraft(p.id, { stockQty: draft.stockQty + 10 })
                            }
                            className="px-2 py-1 rounded-lg bg-[#F3E6D2] text-xs font-semibold cursor-pointer hover:bg-[#F5B82E]/40"
                          >
                            +10
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={1}
                          value={draft.lowStockThreshold}
                          onChange={(e) =>
                            updateStockDraft(p.id, {
                              lowStockThreshold: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-16 px-2 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-[#4B1F0F]/20 bg-white"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateStockDraft(p.id, { isAvailable: !draft.isAvailable })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                            draft.isAvailable
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-red-50 text-red-800 border border-red-200'
                          }`}
                        >
                          {draft.isAvailable ? 'Available' : 'Sold Out'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...p,
                                priceInr: draft.priceInr,
                                stockQty: draft.stockQty,
                                lowStockThreshold: draft.lowStockThreshold,
                                isAvailable: draft.isAvailable,
                                imageUrl: draft.imageUrl,
                              })
                            }
                            className="p-1.5 text-[#4B1F0F] hover:bg-[#F3E6D2] rounded-lg cursor-pointer"
                            title="Edit full product details"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await authFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
                              await loadOverview();
                              await onStoreUpdated();
                            }}
                            className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                            title="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-2">
            <h3 className="text-base font-bold">Recent Stock Movement Ledger</h3>
            <div className="divide-y divide-[#4B1F0F]/10 text-xs max-h-60 overflow-y-auto">
              {data.stockMovements.map((m) => (
                <div key={m.id} className="py-2 flex justify-between gap-4">
                  <span>
                    Product #{m.productId} · {m.reason} ({m.performedBy})
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {m.previousQty} → {m.newQty} ({m.changeQty >= 0 ? `+${m.changeQty}` : m.changeQty})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        );
      })()}

      {tab === 'custom-cakes' && (
        <div className="space-y-4">
          {data.customBookings.length === 0 ? (
            <div className="rounded-2xl border border-[#4B1F0F]/12 bg-white p-8 text-center text-sm text-[#4B1F0F]/65">
              No custom cake bookings received yet.
            </div>
          ) : (
            data.customBookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <span className="font-mono font-bold">{b.bookingCode}</span>
                    <span className="mx-2">·</span>
                    <span className="font-semibold">{b.customerName}</span> ({b.customerPhone})
                    <p className="text-xs text-[#4B1F0F]/70 mt-1">
                      {b.weightKg} · {b.flavour} · {b.eggType} · {b.designPreference} · Event: {b.eventDate} {b.eventTime}
                    </p>
                  </div>
                  <span className="text-xs font-semibold uppercase px-2.5 py-1 rounded-lg bg-[#F3E6D2] h-fit">
                    {b.status}
                  </span>
                </div>
                {b.cakeMessage && (
                  <p className="text-xs">Message on Cake: <strong>"{b.cakeMessage}"</strong></p>
                )}
                <div className="flex flex-wrap gap-4">
                  {b.referenceImageData && (
                    <img
                      src={b.referenceImageData}
                      alt="Cake reference"
                      className="h-28 rounded-xl border border-[#4B1F0F]/15 object-cover"
                    />
                  )}
                  {b.layeredSvgData && (
                    <div
                      className="h-28 w-44 rounded-xl border border-[#4B1F0F]/15 overflow-hidden [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(b.layeredSvgData, { USE_PROFILES: { svg: true } }),
                      }}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#4B1F0F]/10">
                  <button
                    type="button"
                    onClick={async () => {
                      const price = window.prompt('Enter quoted price in INR (₹):', String(b.quotedPriceInr || 850));
                      if (!price) return;
                      await authFetch(`/api/admin/custom-cakes/${b.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ quotedPriceInr: Number(price), status: 'quoted' }),
                      });
                      await loadOverview();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#4B1F0F] text-[#FFF8EC] text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Set Quote (₹)</span>
                  </button>
                  <a
                    href={`https://wa.me/${b.customerPhone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                      `Hello ${b.customerName}, your JDB Bakery Custom Cake (${b.bookingCode}) quote is ₹${b.quotedPriceInr || 'TBD'}.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#25D366] text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Send Quote on WhatsApp</span>
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'promotions' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-4">
            <h2 className="text-lg font-bold">Schedule Storefront Promotion Banner</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="Promotion title"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <input
                value={promoSubtitle}
                onChange={(e) => setPromoSubtitle(e.target.value)}
                placeholder="Subtitle / details"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <input
                value={promoBadge}
                onChange={(e) => setPromoBadge(e.target.value)}
                placeholder="Tag (e.g. Festival Offer)"
                className="px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>

            <LayeredSvgStudio
              mode="promo"
              value={promoSvg}
              onChange={setPromoSvg}
              title="Admin Promotional Banner Layered SVG Studio"
            />

            <button
              type="button"
              onClick={async () => {
                if (!promoTitle.trim() || !promoSubtitle.trim()) return;
                const resp = await authFetch('/api/admin/promotions', {
                  method: 'POST',
                  body: JSON.stringify({
                    titleEn: promoTitle,
                    subtitle: promoSubtitle,
                    badgeText: promoBadge,
                    svgBannerData: promoSvg,
                    showOnTv: true,
                  }),
                });
                if (resp.ok) {
                  setPromoTitle('');
                  setPromoSubtitle('');
                  setActionMsg('Promotion published to Storefront.');
                  await loadOverview();
                  await onStoreUpdated();
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold cursor-pointer"
            >
              Publish Promotion to Storefront
            </button>
          </div>

          <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold">Discount Coupons</h3>
            <div className="flex flex-wrap gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="CODE (e.g. FEST15)"
                className="px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
              <input
                type="number"
                value={couponValue}
                onChange={(e) => setCouponValue(e.target.value)}
                placeholder="% off"
                className="w-24 px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!couponCode.trim()) return;
                  await authFetch('/api/admin/coupons', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: couponCode,
                      discountType: 'percent',
                      discountValue: Number(couponValue),
                      minOrderInr: 200,
                    }),
                  });
                  setCouponCode('');
                  await loadOverview();
                }}
                className="px-4 py-2 rounded-xl bg-[#F5B82E] text-[#4B1F0F] text-sm font-semibold cursor-pointer"
              >
                Add Coupon
              </button>
            </div>
            <div className="divide-y divide-[#4B1F0F]/10 text-sm">
              {data.coupons.map((c) => (
                <div key={c.id} className="py-2 flex justify-between items-center">
                  <span>
                    <strong className="font-mono">{c.code}</strong> · {c.discountValue}
                    {c.discountType === 'percent' ? '%' : '₹'} off (min ₹{c.minOrderInr})
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await authFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                      await loadOverview();
                    }}
                    className="text-xs text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-3">
            <h2 className="text-lg font-bold">Customer Enquiries</h2>
            {data.enquiries.length === 0 ? (
              <p className="text-sm text-[#4B1F0F]/65">No customer enquiries yet.</p>
            ) : (
              <div className="divide-y divide-[#4B1F0F]/10 text-sm">
                {data.enquiries.map((e) => (
                  <div key={e.id} className="py-3 space-y-1">
                    <p className="font-semibold">
                      {e.name} · <span className="font-mono text-xs">{e.phone}</span>
                    </p>
                    <p className="text-xs text-[#4B1F0F]/80">{e.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 space-y-3">
            <h2 className="text-lg font-bold">WhatsApp & Email Dispatch Log</h2>
            <div className="divide-y divide-[#4B1F0F]/10 text-xs max-h-96 overflow-y-auto">
              {data.notificationsLog.map((n) => (
                <div key={n.id} className="py-2.5 space-y-0.5">
                  <div className="flex justify-between font-semibold">
                    <span>
                      {n.channel.toUpperCase()} · {n.eventType} ({n.referenceCode})
                    </span>
                    <span>{n.status}</span>
                  </div>
                  <p className="text-[#4B1F0F]/70">{n.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && settingsDraft && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const resp = await authFetch('/api/admin/settings', {
              method: 'PATCH',
              body: JSON.stringify(settingsDraft),
            });
            if (resp.ok) {
              setActionMsg('Store settings saved and live across storefront.');
              await loadOverview();
              await onStoreUpdated();
            }
          }}
          className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-6 space-y-4 max-w-4xl"
        >
          <h2 className="text-xl font-bold">Business, Maps & Delivery Configuration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Shop Name</label>
              <input
                value={settingsDraft.shopName}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, shopName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Owner Name</label>
              <input
                value={settingsDraft.ownerName}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, ownerName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Exact Shop Address</label>
              <input
                value={settingsDraft.shopAddress}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, shopAddress: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Shop Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={settingsDraft.shopLat}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopLat: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Shop Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={settingsDraft.shopLng}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopLng: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">WhatsApp Business Number</label>
              <input
                value={settingsDraft.whatsappNumber}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Business Notification Email</label>
              <input
                value={settingsDraft.businessEmail}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, businessEmail: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Free Delivery Radius (km)</label>
              <input
                type="number"
                value={settingsDraft.freeDeliveryRadiusKm}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    freeDeliveryRadiusKm: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Extra Fee Beyond Radius (₹/km)</label>
              <input
                type="number"
                value={settingsDraft.extraKmRateInr}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, extraKmRateInr: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">GST %</label>
              <input
                type="number"
                step="0.5"
                value={settingsDraft.gstPercent}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, gstPercent: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Opening Hours</label>
              <input
                value={settingsDraft.openingHours}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, openingHours: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Top Announcement Bar Text</label>
              <input
                value={settingsDraft.announcementText}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold cursor-pointer"
          >
            Save Business Settings
          </button>
        </form>
      )}

      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveEditedProduct(e)}
            className="w-full max-w-2xl rounded-2xl bg-white border border-[#4B1F0F]/20 p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex items-center justify-between border-b border-[#4B1F0F]/10 pb-3">
              <h2 className="text-lg font-bold text-[#4B1F0F]">Edit Product &amp; Stock Photo</h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-lg hover:bg-[#FFF8EC] text-[#4B1F0F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 bg-[#FFF8EC] p-3 rounded-xl border border-[#4B1F0F]/10">
              <img
                src={editingProduct.imageUrl}
                alt={editingProduct.nameEn}
                className="w-20 h-20 rounded-xl object-cover border border-[#4B1F0F]/15 bg-white"
              />
              <div className="space-y-2 flex-1 min-w-[200px]">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-xs font-bold cursor-pointer hover:bg-[#3A170B]">
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {uploadingImgFor === 'edit'
                      ? 'Processing Photo...'
                      : 'Upload New Photo (Phone / Local Storage)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadProductPhoto(file, 'edit');
                    }}
                  />
                </label>
                <input
                  value={editingProduct.imageUrl.startsWith('data:image/') ? '' : editingProduct.imageUrl}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                  }
                  placeholder={
                    editingProduct.imageUrl.startsWith('data:image/')
                      ? 'Uploaded local photo ready (or paste URL to replace)'
                      : 'Or paste image URL'
                  }
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#4B1F0F]/20 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editingProduct.categoryId}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, categoryId: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
                >
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Unit Label</label>
                <input
                  required
                  value={editingProduct.unitLabel}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, unitLabel: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Name (English)</label>
                <input
                  required
                  value={editingProduct.nameEn}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, nameEn: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Name (Telugu)</label>
                <input
                  value={editingProduct.nameTe}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, nameTe: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Name (Hindi)</label>
                <input
                  value={editingProduct.nameHi}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, nameHi: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={editingProduct.priceInr}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        priceInr: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2.5 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Stock</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={editingProduct.stockQty}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stockQty: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-2.5 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Low Alert</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={editingProduct.lowStockThreshold}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        lowStockThreshold: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2.5 py-2 text-sm font-mono rounded-xl border border-[#4B1F0F]/20"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description (English)</label>
              <textarea
                rows={2}
                value={editingProduct.descriptionEn}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, descriptionEn: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProduct.isAvailable}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isAvailable: e.target.checked })
                  }
                />
                <span>Available for Ordering</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProduct.isFeatured}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                  }
                />
                <span>Featured Product</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProduct.isTodaysSpecial}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isTodaysSpecial: e.target.checked })
                  }
                />
                <span>Today&apos;s Special</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#4B1F0F]/10">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-xl border border-[#4B1F0F]/20 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEditProduct}
                className="px-5 py-2 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold cursor-pointer hover:bg-[#3A170B]"
              >
                {savingEditProduct ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
