import React, { useState } from 'react';
import { Cake, CheckCircle2, ImagePlus, MessageCircle } from 'lucide-react';
import type { BusinessSettings, CustomCakeBooking, Lang } from '../types.ts';
import { UI_COPY } from '../i18n/translations.ts';
import { LayeredSvgStudio } from './LayeredSvgStudio.tsx';
import { auth } from '../lib/firebase.ts';
import { apiFetch } from '../lib/api.ts';

export const CustomCakeView: React.FC<{
  settings: BusinessSettings;
  lang: Lang;
}> = ({ settings, lang }) => {
  const copy = UI_COPY[lang];
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [flavour, setFlavour] = useState('Chocolate Truffle');
  const [weightKg, setWeightKg] = useState('1 kg');
  const [eggType, setEggType] = useState('Eggless');
  const [designPreference, setDesignPreference] = useState('Photo / Fondant Theme Cake');
  const [cakeMessage, setCakeMessage] = useState('Happy Birthday!');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('6:00 PM');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [referenceImageData, setReferenceImageData] = useState('');
  const [layeredSvgData, setLayeredSvgData] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    booking: CustomCakeBooking;
    whatsappUrl: string;
  } | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setErrorMsg('Please select a reference image under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceImageData(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!customerName.trim() || !customerPhone.trim() || !eventDate) {
      setErrorMsg('Name, mobile number, and celebration date are required.');
      return;
    }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const user = auth.currentUser;
      if (user) {
        headers['Authorization'] = `Bearer ${await user.getIdToken()}`;
      }
      const resp = await apiFetch('/api/custom-cakes', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          flavour,
          weightKg,
          eggType,
          designPreference,
          cakeMessage,
          eventDate,
          eventTime,
          specialInstructions,
          referenceImageData,
          layeredSvgData,
        }),
      });
      const data = (await resp.json()) as {
        booking?: CustomCakeBooking;
        error?: string;
        notifications?: { whatsappClickToChatUrl?: string };
      };
      if (!resp.ok || !data.booking) {
        setErrorMsg(data.error || 'Failed to submit booking request.');
        return;
      }
      setConfirmed({
        booking: data.booking,
        whatsappUrl:
          data.notifications?.whatsappClickToChatUrl ||
          `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
            "Namaste JDB Bakery! I'd like to discuss my custom cake request.",
          )}`,
      });
    } catch {
      setErrorMsg('Network error submitting custom cake request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/65">
          Bespoke Bakery Studio · Eluru
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#4B1F0F]">{copy.customCakeCtaTitle}</h1>
        <p className="text-sm sm:text-base text-[#4B1F0F]/80">{copy.customCakeCtaDesc}</p>
      </div>

      {confirmed ? (
        <div className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-6 sm:p-8 space-y-4 max-w-2xl">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-700" />
            <div>
              <p className="text-xs uppercase font-semibold text-[#4B1F0F]/60">
                Booking Sent for Owner Approval & Quotation
              </p>
              <h2 className="text-2xl font-bold font-mono">{confirmed.booking.bookingCode}</h2>
            </div>
          </div>
          <p className="text-sm text-[#4B1F0F]/80">
            Thank you <strong>{confirmed.booking.customerName}</strong>! We received your request for a{' '}
            <strong>
              {confirmed.booking.weightKg} {confirmed.booking.flavour}
            </strong>{' '}
            ({confirmed.booking.eggType}) cake for <strong>{confirmed.booking.eventDate}</strong>.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={confirmed.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] text-white text-sm font-semibold hover:opacity-95"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Discuss Design on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => setConfirmed(null)}
              className="px-5 py-2.5 rounded-xl border border-[#4B1F0F]/20 text-sm font-semibold hover:bg-[#FFF8EC] cursor-pointer"
            >
              Book Another Custom Cake
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-2xl border border-[#4B1F0F]/15 bg-white p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-[#4B1F0F]/10 pb-3">
              <Cake className="w-5 h-5 text-[#4B1F0F]" />
              <h2 className="text-xl font-bold">1. Custom Cake Order Details</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Your Name *</label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">WhatsApp / Mobile *</label>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email (for Quote Receipt)</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Flavour *</label>
                <select
                  value={flavour}
                  onChange={(e) => setFlavour(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
                >
                  <option>Chocolate Truffle</option>
                  <option>Black Forest</option>
                  <option>Pineapple Cool</option>
                  <option>Butterscotch Crunch</option>
                  <option>Red Velvet Cream</option>
                  <option>Vanilla Classic</option>
                  <option>Ice Cream Cake</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Weight *</label>
                <select
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
                >
                  <option>½ kg</option>
                  <option>1 kg</option>
                  <option>1.5 kg</option>
                  <option>2 kg</option>
                  <option>3 kg (2-Tier)</option>
                  <option>4 kg+ (3-Tier)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Preference</label>
                <select
                  value={eggType}
                  onChange={(e) => setEggType(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
                >
                  <option>Eggless</option>
                  <option>Regular (With Egg)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Design Style</label>
                <select
                  value={designPreference}
                  onChange={(e) => setDesignPreference(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20 bg-white"
                >
                  <option>Photo / Fondant Theme Cake</option>
                  <option>Cartoon Theme (Doraemon / Car)</option>
                  <option>Floral & Heart Tiered</option>
                  <option>Minimalist Buttercream</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Celebration Date *</label>
                <input
                  required
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Pickup / Delivery Time</label>
                <input
                  type="text"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  placeholder="6:00 PM"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Message on Cake</label>
                <input
                  type="text"
                  value={cakeMessage}
                  onChange={(e) => setCakeMessage(e.target.value)}
                  placeholder="Happy Birthday!"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Upload Cake Reference Photo (Optional)
                </label>
                <label className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-dashed border-[#4B1F0F]/30 bg-[#FFF8EC]/60 text-sm cursor-pointer hover:bg-[#F3E6D2]/50">
                  <ImagePlus className="w-4 h-4" />
                  <span>{referenceImageData ? 'Reference Image Attached (Click to replace)' : 'Choose reference image (JPG/PNG)'}</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                {referenceImageData && (
                  <img
                    src={referenceImageData}
                    alt="Uploaded cake reference"
                    className="mt-2 h-28 rounded-xl object-cover border border-[#4B1F0F]/15"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Special Instructions</label>
                <textarea
                  rows={3}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Color palette, less sugar, topper details, delivery area in Eluru..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#4B1F0F]/20"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#4B1F0F]/10">
              <p className="text-xs text-[#4B1F0F]/70">
                Starter rates: Normal ½ kg from ₹150 · Cool Cake ½ kg from ₹300 · Cash on Delivery supported
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] font-semibold text-sm hover:bg-[#3A170B] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting Booking...' : 'Submit Custom Cake Booking'}
              </button>
            </div>
          </form>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4B1F0F]/65 mb-2">
              2. Optional — Attach an Editable Layered SVG Cake Topper / Greeting Card
            </p>
            <LayeredSvgStudio
              mode="cake"
              value={layeredSvgData}
              onChange={setLayeredSvgData}
              title="Custom Cake Topper & Greeting Card Layered Studio"
            />
          </div>
        </div>
      )}
    </section>
  );
};
