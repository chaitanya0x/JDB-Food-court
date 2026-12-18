import React from 'react';
import {
  Award,
  Clock,
  ExternalLink,
  HeartHandshake,
  Instagram,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  INSTAGRAM_URL,
  WHATSAPP_DEFAULT_MSG,
  type BusinessSettings,
  type Lang,
} from '../types.ts';
import { UI_COPY } from '../i18n/translations.ts';
import { BakeryImage } from './MotionUI.tsx';
import { StoreMap } from './StoreMap.tsx';

export const AboutOwnerView: React.FC<{
  settings: BusinessSettings;
  lang: Lang;
}> = ({ settings, lang }) => {
  const copy = UI_COPY[lang];
  const whatsappClean = settings.whatsappNumber.replace(/[^\d]/g, '');
  const whatsappHref = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    WHATSAPP_DEFAULT_MSG,
  )}`;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12 text-[#4B1F0F]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#4B1F0F]/15 bg-[#F3E6D2] shadow-sm">
          <BakeryImage
            src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.26_PM__1__4f5a75a1.jpeg"
            alt="Proprietor K. Durga Rao Garu at JDB Bakery and Food Stall, Eluru"
            className="w-full h-full min-h-[380px] object-cover object-top"
          />
        </div>

        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#4B1F0F]/12 p-6 sm:p-9 flex flex-col justify-between gap-6 shadow-xs">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#4B1F0F]/65">
              Duggirala Center, Eluru · Taste the Happiness!
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight">{copy.meetOwnerTitle}</h1>
            <p className="text-sm sm:text-base text-[#4B1F0F]/80 leading-relaxed">
              Welcome to <strong>{settings.shopName}</strong> (J.D.B. అయ్యంగారి బేకరి ఫాస్ట్‌ఫుడ్స్ &amp; స్వీట్స్).
              Led by proprietor <strong>{settings.ownerName}</strong>, our Duggirala Center storefront serves Eluru
              families with warm oven-baked butter rolls, soft sponge &amp; chilled cool cakes, flaky hot puffs,
              evening savoury snacks, traditional Andhra sweets, and authentic Seethamma Pickles.
            </p>
            <div className="rounded-2xl bg-[#FFF8EC] border border-[#F5B82E]/60 px-4 py-3 text-sm font-medium text-[#4B1F0F] flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#4B1F0F] shrink-0" />
              <span>{copy.visitDirectly}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#4B1F0F]/10 text-xs">
            <div className="space-y-1">
              <Award className="w-4 h-4 text-[#4B1F0F]" />
              <p className="font-bold">Trusted Local Bakery</p>
              <p className="text-[#4B1F0F]/70">Warm hospitality &amp; custom party catering in Eluru.</p>
            </div>
            <div className="space-y-1">
              <ShieldCheck className="w-4 h-4 text-[#4B1F0F]" />
              <p className="font-bold">Fresh Daily Batches</p>
              <p className="text-[#4B1F0F]/70">Cakes, puffs, sweets &amp; pickles stocked fresh daily.</p>
            </div>
            <div className="space-y-1">
              <HeartHandshake className="w-4 h-4 text-[#4B1F0F]" />
              <p className="font-bold">Honest Cash on Delivery</p>
              <p className="text-[#4B1F0F]/70">
                Free within {settings.freeDeliveryRadiusKm} km · ₹{settings.extraKmRateInr}/km beyond.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] text-white text-sm font-semibold hover:opacity-95"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp {settings.whatsappNumber}</span>
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F3E6D2] text-[#4B1F0F] text-sm font-semibold hover:bg-[#F5B82E] transition-colors"
            >
              <Instagram className="w-4 h-4" />
              <span>@jdb_foodcourt</span>
            </a>
            <a
              href={settings.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold hover:bg-[#3A170B]"
            >
              <MapPin className="w-4 h-4" />
              <span>{copy.getDirections}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#4B1F0F]/15 bg-white flex flex-col shadow-xs">
          <BakeryImage
            src="/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.27_PM_b869fb8f.jpeg"
            alt="JDB Iyengari Bakery Fastfoods and Sweets storefront in Duggirala Center, Eluru"
            className="w-full h-64 object-cover"
          />
          <div className="p-5 space-y-2 text-sm">
            <p className="font-bold text-base">Come Directly &amp; Visit Our Store</p>
            <p className="text-[#4B1F0F]/80">{settings.shopAddress}</p>
            <p className="text-xs font-semibold text-[#4B1F0F] flex items-center gap-1.5 pt-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{settings.openingHours}</span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <StoreMap settings={settings} mode="storefront" heightClass="h-full min-h-[340px]" />
        </div>
      </div>
    </section>
  );
};
