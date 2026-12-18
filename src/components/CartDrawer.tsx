import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  WHATSAPP_DEFAULT_MSG,
  type BusinessSettings,
  type CartItem,
  type Lang,
  type OrderRecord,
} from '../types.ts';
import { UI_COPY } from '../i18n/translations.ts';
import { BakeryImage } from './MotionUI.tsx';
import { StoreMap } from './StoreMap.tsx';
import { auth } from '../lib/firebase.ts';
import { apiFetch } from '../lib/api.ts';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClearCart: () => void;
  settings: BusinessSettings;
  lang: Lang;
  onOrderSuccess: (orderCode: string) => void;
  justAddedLabel?: string | null;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onClearCart,
  settings,
  lang,
  onOrderSuccess,
  justAddedLabel,
}) => {
  const copy = UI_COPY[lang];
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');

  useEffect(() => {
    if (justAddedLabel && open) {
      setStep('cart');
    }
  }, [justAddedLabel, open]);
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [preferredTime, setPreferredTime] = useState('Within 45–60 mins');
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [deliveryFeeInr, setDeliveryFeeInr] = useState<number>(0);
  const [distanceLoading, setDistanceLoading] = useState(false);
  const [distanceNote, setDistanceNote] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [discountInr, setDiscountInr] = useState<number>(0);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedData, setConfirmedData] = useState<{
    order: OrderRecord;
    whatsappUrl: string;
    emailSent: boolean;
    whatsappApiSent: boolean;
  } | null>(null);

  const subtotalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const taxableInr = Math.max(0, subtotalInr - discountInr);
  const gstInr = Math.round((taxableInr * settings.gstPercent) / 100);
  const activeDeliveryFee = deliveryType === 'pickup' ? 0 : deliveryFeeInr;
  const totalInr = taxableInr + gstInr + activeDeliveryFee;

  const calculateDistance = async (params: { address?: string; lat?: number; lng?: number }) => {
    setDistanceLoading(true);
    setDistanceNote(null);
    try {
      const resp = await apiFetch('/api/maps/distance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = (await resp.json()) as {
        lat?: number;
        lng?: number;
        resolvedAddress?: string;
        distanceKm?: number;
        deliveryFeeInr?: number;
        isFreeDelivery?: boolean;
        error?: string;
        status?: string;
        fallbackDistanceKm?: number;
      };
      if (resp.status === 429 || data.status === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (!resp.ok) {
        setDistanceNote(data.error || 'Could not compute distance. Please tap your location on the map.');
        return;
      }
      if (typeof data.lat === 'number' && typeof data.lng === 'number') {
        setDeliveryCoords({ lat: data.lat, lng: data.lng });
      }
      if (data.resolvedAddress && !deliveryAddress) {
        setDeliveryAddress(data.resolvedAddress);
      }
      const km = data.distanceKm ?? 0;
      const fee = data.deliveryFeeInr ?? 0;
      setDistanceKm(km);
      setDeliveryFeeInr(fee);
      setDistanceNote(
        km <= settings.freeDeliveryRadiusKm
          ? `${km} km from Duggirala Center — Free Delivery!`
          : `${km} km from shop (${(km - settings.freeDeliveryRadiusKm).toFixed(
              1,
            )} km beyond ${settings.freeDeliveryRadiusKm} km × ₹${settings.extraKmRateInr}/km = ₹${fee})`,
      );
    } catch {
      setDistanceNote('Unable to reach distance service. Please try again.');
    } finally {
      setDistanceLoading(false);
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponMsg(null);
    try {
      const resp = await apiFetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotalInr }),
      });
      const data = (await resp.json()) as {
        coupon?: { code: string };
        discountInr?: number;
        error?: string;
      };
      if (!resp.ok || !data.coupon) {
        setAppliedCoupon('');
        setDiscountInr(0);
        setCouponMsg(data.error || 'Invalid coupon.');
        return;
      }
      setAppliedCoupon(data.coupon.code);
      setDiscountInr(data.discountInr || 0);
      setCouponMsg(`Applied ${data.coupon.code}: -₹${data.discountInr}`);
    } catch {
      setCouponMsg('Failed to validate coupon.');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMsg('Please enter your name and phone number.');
      return;
    }
    if (deliveryType === 'delivery' && !deliveryAddress.trim()) {
      setErrorMsg('Please enter your Eluru delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const currentUser = auth.currentUser;
      if (currentUser) {
        const token = await currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }

      const resp = await apiFetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          deliveryType,
          deliveryAddress,
          landmark,
          deliveryLat: deliveryCoords?.lat,
          deliveryLng: deliveryCoords?.lng,
          couponCode: appliedCoupon,
          specialInstructions,
          preferredDeliveryTime: preferredTime,
          items: items.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            variantLabel: i.variantLabel,
            cakeMessage: i.cakeMessage,
          })),
        }),
      });
      const data = (await resp.json()) as {
        order?: OrderRecord;
        error?: string;
        notifications?: {
          email?: { sent: boolean };
          whatsapp?: { sent: boolean };
          whatsappClickToChatUrl?: string;
        };
      };
      if (!resp.ok || !data.order) {
        setErrorMsg(data.error || 'Could not place order.');
        return;
      }

      setConfirmedData({
        order: data.order,
        whatsappUrl:
          data.notifications?.whatsappClickToChatUrl ||
          `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
            WHATSAPP_DEFAULT_MSG,
          )}`,
        emailSent: Boolean(data.notifications?.email?.sent),
        whatsappApiSent: Boolean(data.notifications?.whatsapp?.sent),
      });
      setStep('confirmed');
      onClearCart();
    } catch {
      setErrorMsg('Network error while placing order.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedData(null);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetAndClose}
            className="fixed inset-0 bg-[#4B1F0F]/45 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="relative z-10 w-full max-w-xl bg-[#FFF8EC] text-[#4B1F0F] h-full shadow-2xl flex flex-col border-l border-[#4B1F0F]/15"
          >
            <div className="px-5 py-4 border-b border-[#4B1F0F]/10 bg-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#4B1F0F]" />
                <h2 className="text-lg font-bold">
                  {step === 'cart'
                    ? `${copy.cart} (${items.reduce((s, i) => s + i.quantity, 0)})`
                    : step === 'checkout'
                    ? copy.checkoutTitle
                    : 'Order Confirmed (COD)'}
                </h2>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="p-2 rounded-lg hover:bg-[#F3E6D2] text-[#4B1F0F] cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {justAddedLabel && step === 'cart' && items.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Added to your cart: {justAddedLabel}</span>
                </motion.div>
              )}
              {step === 'cart' && (
                <>
                  {items.length === 0 ? (
                    <div className="py-16 text-center space-y-3">
                      <ShoppingBag className="w-10 h-10 mx-auto text-[#4B1F0F]/35" />
                      <p className="text-base font-semibold">Your bakery bag is empty</p>
                      <p className="text-sm text-[#4B1F0F]/65 max-w-xs mx-auto">
                        Add fresh cool cakes, hot puffs, sweets, or Seethamma pickles to start your order.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="divide-y divide-[#4B1F0F]/10 bg-white rounded-2xl border border-[#4B1F0F]/10 overflow-hidden">
                        {items.map((item) => (
                          <div key={item.key} className="p-4 flex gap-3.5 items-center">
                            <BakeryImage
                              src={item.product.imageUrl}
                              alt={item.product.nameEn}
                              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#4B1F0F]/10"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm truncate">{item.product.nameEn}</p>
                              <p className="text-xs text-[#4B1F0F]/65">
                                {item.variantLabel || item.product.unitLabel}
                                {item.cakeMessage ? ` · "${item.cakeMessage}"` : ''}
                              </p>
                              <p className="text-sm font-mono font-semibold tabular-nums mt-1">
                                ₹{item.unitPriceInr * item.quantity}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.key, -1)}
                                className="w-7 h-7 rounded-lg border border-[#4B1F0F]/20 flex items-center justify-center hover:bg-[#F3E6D2] cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-sm font-mono tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.key, 1)}
                                className="w-7 h-7 rounded-lg border border-[#4B1F0F]/20 flex items-center justify-center hover:bg-[#F3E6D2] cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemove(item.key)}
                                className="p-1.5 text-[#4B1F0F]/50 hover:text-red-700 cursor-pointer"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="bg-white rounded-2xl border border-[#4B1F0F]/10 p-4 space-y-3">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Tag className="w-4 h-4 text-[#4B1F0F]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={couponInput}
                              onChange={(e) => setCouponInput(e.target.value)}
                              placeholder="Coupon code (try JDBWELCOME)"
                              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleApplyCoupon()}
                            className="px-4 py-2 rounded-xl bg-[#F3E6D2] text-[#4B1F0F] text-sm font-semibold hover:bg-[#F5B82E] transition-colors cursor-pointer"
                          >
                            Apply
                          </button>
                        </div>
                        {couponMsg && <p className="text-xs text-[#4B1F0F]/80">{couponMsg}</p>}

                        <div className="pt-2 border-t border-[#4B1F0F]/10 space-y-1.5 text-sm">
                          <div className="flex justify-between">
                            <span className="text-[#4B1F0F]/70">Subtotal</span>
                            <span className="font-mono tabular-nums">₹{subtotalInr}</span>
                          </div>
                          {discountInr > 0 && (
                            <div className="flex justify-between text-emerald-800">
                              <span>Discount ({appliedCoupon})</span>
                              <span className="font-mono tabular-nums">-₹{discountInr}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-[#4B1F0F]/70">GST ({settings.gstPercent}%)</span>
                            <span className="font-mono tabular-nums">₹{gstInr}</span>
                          </div>
                          <div className="flex justify-between font-bold text-base pt-1.5 border-t border-[#4B1F0F]/10">
                            <span>Estimated Total (before delivery)</span>
                            <span className="font-mono tabular-nums">₹{taxableInr + gstInr}</span>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              {step === 'checkout' && (
                <form id="cod-checkout-form" onSubmit={(e) => void handleSubmitOrder(e)} className="space-y-4">
                  <div className="rounded-xl bg-[#F3E6D2] px-4 py-3 text-xs font-medium text-[#4B1F0F] flex items-center justify-between">
                    <span>{copy.codOnlyBadge}</span>
                    <span>{copy.freeDeliveryRule}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F3E6D2]">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('delivery')}
                      className={`py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        deliveryType === 'delivery' ? 'bg-white text-[#4B1F0F] shadow-xs' : 'text-[#4B1F0F]/70'
                      }`}
                    >
                      <Truck className="w-4 h-4" />
                      <span>Home Delivery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryType('pickup')}
                      className={`py-2 px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        deliveryType === 'pickup' ? 'bg-white text-[#4B1F0F] shadow-xs' : 'text-[#4B1F0F]/70'
                      }`}
                    >
                      <MapPin className="w-4 h-4" />
                      <span>Store Pickup</span>
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#4B1F0F]/10 p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Full Name *</label>
                        <input
                          required
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Your name"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Mobile Number *</label>
                        <input
                          required
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Email (for order receipt)</label>
                        <input
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="Optional email"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Preferred Time</label>
                        <select
                          value={preferredTime}
                          onChange={(e) => setPreferredTime(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white focus:outline-none focus:border-[#4B1F0F]"
                        >
                          <option value="Within 45–60 mins">Within 45–60 mins</option>
                          <option value="Evening (4:00 PM – 7:00 PM)">Evening (4:00 PM – 7:00 PM)</option>
                          <option value="Night (7:00 PM – 9:30 PM)">Night (7:00 PM – 9:30 PM)</option>
                          <option value="Tomorrow Morning (8:00 AM – 11:00 AM)">Tomorrow Morning</option>
                        </select>
                      </div>
                    </div>

                    {deliveryType === 'delivery' && (
                      <div className="space-y-3 pt-2 border-t border-[#4B1F0F]/10">
                        <div>
                          <label className="block text-xs font-semibold mb-1">
                            Delivery Address in Eluru *
                          </label>
                          <div className="flex gap-2">
                            <input
                              required
                              type="text"
                              value={deliveryAddress}
                              onChange={(e) => setDeliveryAddress(e.target.value)}
                              placeholder="House No, Street, Colony, Eluru"
                              className="flex-1 px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                            />
                            <button
                              type="button"
                              onClick={() => void calculateDistance({ address: deliveryAddress })}
                              disabled={distanceLoading || !deliveryAddress.trim()}
                              className="px-3 py-2 rounded-xl bg-[#F3E6D2] text-xs font-semibold hover:bg-[#F5B82E] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {distanceLoading ? 'Checking...' : 'Check Distance'}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold mb-1">Nearby Landmark</label>
                          <input
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            placeholder="Near temple, school, or main road"
                            className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                          />
                        </div>

                        <div>
                          <p className="text-xs font-semibold mb-1.5">
                            Pin Delivery Location on Google Maps (for {settings.freeDeliveryRadiusKm} km Free Radius Check)
                          </p>
                          <StoreMap
                            settings={settings}
                            mode="picker"
                            deliveryCoords={deliveryCoords}
                            heightClass="h-[220px]"
                            onSelectDeliveryCoords={(coords) => {
                              setDeliveryCoords({ lat: coords.lat, lng: coords.lng });
                              if (coords.address) setDeliveryAddress(coords.address);
                              void calculateDistance({
                                lat: coords.lat,
                                lng: coords.lng,
                                address: coords.address,
                              });
                            }}
                          />
                          {distanceNote && (
                            <p className="text-xs font-medium text-[#4B1F0F] bg-[#FFF8EC] border border-[#F5B82E]/60 rounded-lg px-3 py-2 mt-2">
                              {distanceNote}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold mb-1">Special Instructions</label>
                      <textarea
                        rows={2}
                        value={specialInstructions}
                        onChange={(e) => setSpecialInstructions(e.target.value)}
                        placeholder="Extra spice, birthday knife/candles, call on arrival..."
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                      />
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#4B1F0F]/10 p-4 space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#4B1F0F]/70">Items Subtotal</span>
                      <span className="font-mono tabular-nums">₹{subtotalInr}</span>
                    </div>
                    {discountInr > 0 && (
                      <div className="flex justify-between text-emerald-800">
                        <span>Coupon ({appliedCoupon})</span>
                        <span className="font-mono tabular-nums">-₹{discountInr}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-[#4B1F0F]/70">GST ({settings.gstPercent}%)</span>
                      <span className="font-mono tabular-nums">₹{gstInr}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4B1F0F]/70">
                        Delivery Fee {deliveryType === 'delivery' && distanceKm > 0 ? `(${distanceKm} km)` : ''}
                      </span>
                      <span className="font-mono tabular-nums">
                        {activeDeliveryFee === 0 ? 'Free' : `₹${activeDeliveryFee}`}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-base pt-2 border-t border-[#4B1F0F]/10">
                      <span>Cash Payable on Delivery</span>
                      <span className="font-mono tabular-nums">₹{totalInr}</span>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
                      {errorMsg}
                    </div>
                  )}
                </form>
              )}

              {step === 'confirmed' && confirmedData && (
                <div className="bg-white rounded-2xl border border-[#4B1F0F]/15 p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-9 h-9 text-emerald-700 shrink-0" />
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#4B1F0F]/60 font-semibold">
                        Cash on Delivery Order Placed
                      </p>
                      <h3 className="text-xl font-bold font-mono">{confirmedData.order.orderCode}</h3>
                    </div>
                  </div>

                  <p className="text-sm text-[#4B1F0F]/80">
                    Thank you, <strong>{confirmedData.order.customerName}</strong>! Your order for{' '}
                    <strong className="font-mono">₹{confirmedData.order.totalInr}</strong> (Cash on
                    Delivery) has been received by JDB Bakery.
                  </p>

                  <div className="rounded-xl bg-[#FFF8EC] border border-[#4B1F0F]/10 p-3 text-xs space-y-1">
                    <p>
                      WhatsApp Status:{' '}
                      <strong>
                        {confirmedData.whatsappApiSent
                          ? 'Automated confirmation sent'
                          : 'Click below to send instant order summary on WhatsApp'}
                      </strong>
                    </p>
                    <p>
                      Email Status:{' '}
                      <strong>
                        {confirmedData.emailSent
                          ? 'Confirmation email dispatched'
                          : 'Email service not connected (order saved in store dashboard)'}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <a
                      href={confirmedData.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] text-white text-sm font-semibold hover:opacity-95"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send via WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onOrderSuccess(confirmedData.order.orderCode);
                        resetAndClose();
                      }}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold hover:bg-[#3A170B] cursor-pointer"
                    >
                      Track Live Order
                    </button>
                  </div>
                </div>
              )}
            </div>

            {items.length > 0 && step !== 'confirmed' && (
              <div className="p-4 border-t border-[#4B1F0F]/10 bg-white flex gap-3">
                {step === 'cart' ? (
                  <button
                    type="button"
                    onClick={() => setStep('checkout')}
                    className="w-full py-3 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] font-semibold text-sm hover:bg-[#3A170B] transition-colors cursor-pointer"
                  >
                    Proceed to COD Checkout · ₹{taxableInr + gstInr}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setStep('cart')}
                      className="px-4 py-3 rounded-xl border border-[#4B1F0F]/20 text-sm font-semibold hover:bg-[#FFF8EC] cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      form="cod-checkout-form"
                      disabled={submitting}
                      className="flex-1 py-3 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] font-semibold text-sm hover:bg-[#3A170B] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? 'Confirming Order...' : `${copy.placeCodOrder} · ₹${totalInr}`}
                    </button>
                  </>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
