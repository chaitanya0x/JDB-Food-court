import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChefHat, ClipboardCheck, PackageCheck, RefreshCw, Search, Truck } from 'lucide-react';
import type { BusinessSettings, Lang, OrderRecord } from '../types.ts';
import { UI_COPY } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';

const STAGES = [
  { key: 'order_received', label: 'Order Received', icon: ClipboardCheck },
  { key: 'order_confirmed', label: 'Order Confirmed', icon: Check },
  { key: 'preparing', label: 'Preparing Fresh', icon: ChefHat },
  { key: 'ready_out_for_delivery', label: 'Ready / Out for Delivery', icon: Truck },
  { key: 'delivered', label: 'Delivered / Completed', icon: PackageCheck },
];

export const TrackOrderView: React.FC<{
  initialOrderCode?: string;
  settings: BusinessSettings;
  lang: Lang;
}> = ({ initialOrderCode = '', settings, lang }) => {
  const copy = UI_COPY[lang];
  const [orderCode, setOrderCode] = useState(initialOrderCode);
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [items, setItems] = useState<NonNullable<OrderRecord['items']>>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialOrderCode) setOrderCode(initialOrderCode);
  }, [initialOrderCode]);

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!orderCode.trim() || phone.replace(/[^\d]/g, '').length < 4) return;
      if (!silent) setLoading(true);
      setErrorMsg(null);
      try {
        const resp = await apiFetch(
          `/api/orders/track?orderCode=${encodeURIComponent(orderCode.trim())}&phone=${encodeURIComponent(
            phone.trim(),
          )}`,
        );
        const data = (await resp.json()) as {
          order?: OrderRecord;
          items?: NonNullable<OrderRecord['items']>;
          error?: string;
        };
        if (!resp.ok || !data.order) {
          setOrder(null);
          setErrorMsg(data.error || 'Order not found.');
          return;
        }
        setOrder(data.order);
        setItems(data.items || []);
      } catch {
        if (!silent) setErrorMsg('Could not check order status right now.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [orderCode, phone],
  );

  useEffect(() => {
    if (!order || order.status === 'delivered' || order.status === 'cancelled') return;
    const timer = window.setInterval(() => {
      void fetchOrder(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [order, fetchOrder]);

  const activeIndex = order ? STAGES.findIndex((s) => s.key === order.status) : -1;

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/65">
          Real-Time Bakery Status
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#4B1F0F]">{copy.trackOrderTitle}</h1>
        <p className="text-sm text-[#4B1F0F]/75">
          Enter your Order ID (for example <span className="font-mono">JDB-12345678</span>) and the
          last 4 or full digits of your phone number to verify and view live preparation progress.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchOrder(false);
        }}
        className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-semibold mb-1">Order ID</label>
          <input
            required
            type="text"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
            placeholder="JDB-XXXXXXXX"
            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold mb-1">Phone (Last 4+ Digits)</label>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 2617"
            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold hover:bg-[#3A170B] disabled:opacity-60 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking...' : 'Track Order'}</span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {order && (
        <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#4B1F0F]/10">
            <div>
              <p className="text-xs uppercase font-semibold text-[#4B1F0F]/60">Verified Order</p>
              <h2 className="text-2xl font-bold font-mono">{order.orderCode}</h2>
              <p className="text-xs text-[#4B1F0F]/70 mt-0.5">
                {order.customerName} · {order.deliveryType === 'pickup' ? 'Store Pickup' : 'Home Delivery'} · Cash on Delivery (₹{order.totalInr})
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchOrder(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4B1F0F]/20 text-xs font-medium hover:bg-[#FFF8EC] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </button>
          </div>

          {order.status === 'cancelled' ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-900">
              This order was cancelled. Please contact {settings.whatsappNumber} on WhatsApp for assistance.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {STAGES.map((stage, idx) => {
                const Icon = stage.icon;
                const reached = idx <= activeIndex;
                const current = idx === activeIndex;
                return (
                  <div
                    key={stage.key}
                    className={`rounded-xl p-3.5 border transition-colors ${
                      current
                        ? 'bg-[#4B1F0F] text-[#FFF8EC] border-[#4B1F0F]'
                        : reached
                        ? 'bg-[#F3E6D2] text-[#4B1F0F] border-[#F5B82E]'
                        : 'bg-[#FFF8EC]/40 text-[#4B1F0F]/45 border-[#4B1F0F]/10'
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-2" />
                    <p className="text-xs font-semibold leading-snug">{stage.label}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-[#4B1F0F]/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4B1F0F]/65 mb-2">
              Order Items
            </p>
            <div className="divide-y divide-[#4B1F0F]/10 text-sm">
              {items.map((item) => (
                <div key={item.id} className="py-2 flex justify-between">
                  <span>
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-mono tabular-nums font-medium">₹{item.lineTotalInr}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
