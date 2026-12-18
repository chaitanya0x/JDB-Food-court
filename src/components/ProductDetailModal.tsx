import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { Category, Lang, Product, ProductVariant } from '../types.ts';
import { UI_COPY } from '../i18n/translations.ts';
import { BakeryImage } from './MotionUI.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  category?: Category;
  lang: Lang;
  onClose: () => void;
  onAddToCart: (args: {
    product: Product;
    quantity: number;
    variantLabel?: string;
    unitPriceInr: number;
    cakeMessage?: string;
  }) => void;
}

export function parseVariants(product: Product): ProductVariant[] {
  if (product.variantsJson) {
    try {
      const parsed = JSON.parse(product.variantsJson) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(
          (v): v is ProductVariant =>
            typeof v === 'object' &&
            v !== null &&
            typeof (v as ProductVariant).label === 'string' &&
            typeof (v as ProductVariant).priceInr === 'number',
        );
      }
    } catch {
      // Fallback to default unit
    }
  }
  return [{ label: product.unitLabel, priceInr: product.priceInr }];
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  category,
  lang,
  onClose,
  onAddToCart,
}) => {
  const copy = UI_COPY[lang];
  const variants = useMemo(() => (product ? parseVariants(product) : []), [product]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [cakeMessage, setCakeMessage] = useState('');
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setSelectedVariantIdx(0);
    setQuantity(1);
    setCakeMessage('');
    setJustAdded(false);
  }, [product?.id]);

  if (!product) return null;

  const activeVariant = variants[selectedVariantIdx] || {
    label: product.unitLabel,
    priceInr: product.priceInr,
  };
  const title = lang === 'te' ? product.nameTe : lang === 'hi' ? product.nameHi : product.nameEn;
  const desc =
    lang === 'te'
      ? product.descriptionTe
      : lang === 'hi'
      ? product.descriptionHi
      : product.descriptionEn;
  const catName = category
    ? lang === 'te'
      ? category.nameTe
      : lang === 'hi'
      ? category.nameHi
      : category.nameEn
    : 'JDB Bakery';

  const isCake = category?.slug === 'cakes' || product.slug.includes('cake');
  const outOfStock = !product.isAvailable || product.stockQty <= 0;

  const handleAdd = () => {
    if (outOfStock) return;
    onAddToCart({
      product,
      quantity,
      variantLabel: activeVariant.label,
      unitPriceInr: activeVariant.priceInr,
      cakeMessage: cakeMessage.trim() || undefined,
    });
    setJustAdded(true);
    window.setTimeout(() => {
      setJustAdded(false);
      onClose();
    }, 550);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#4B1F0F]/50 backdrop-blur-xs"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FFF8EC] border border-[#4B1F0F]/15 shadow-2xl text-[#4B1F0F]"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-white/90 text-[#4B1F0F] border border-[#4B1F0F]/15 hover:bg-[#F3E6D2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 bg-[#F3E6D2]">
              <BakeryImage
                src={product.imageUrl}
                alt={title}
                className="w-full h-60 md:h-full object-cover"
              />
            </div>

            <div className="md:col-span-7 p-6 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#4B1F0F]/65">
                  {catName} · {product.stockQty > 0 ? `${product.stockQty} in stock` : copy.outOfStock}
                </p>
                <h2 className="text-2xl font-bold mt-1 leading-snug">{title}</h2>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#4B1F0F] mt-2">
                  ₹{activeVariant.priceInr}
                  <span className="text-xs font-sans font-normal text-[#4B1F0F]/65 ml-2">
                    ({activeVariant.label})
                  </span>
                </p>
              </div>

              <p className="text-sm text-[#4B1F0F]/80 leading-relaxed">{desc}</p>

              {product.isDemoData && (
                <p className="text-[11px] text-[#4B1F0F]/70 bg-[#F3E6D2]/80 rounded-lg px-3 py-1.5 border border-[#4B1F0F]/10">
                  {copy.demoNote}
                </p>
              )}

              {variants.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Select Weight / Option</label>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v, idx) => (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setSelectedVariantIdx(idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                          selectedVariantIdx === idx
                            ? 'bg-[#4B1F0F] text-[#FFF8EC] border-[#4B1F0F]'
                            : 'bg-white text-[#4B1F0F] border-[#4B1F0F]/20 hover:bg-[#F3E6D2]'
                        }`}
                      >
                        {v.label} · ₹{v.priceInr}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isCake && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Optional Message on Cake
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={cakeMessage}
                    onChange={(e) => setCakeMessage(e.target.value)}
                    placeholder="e.g. Happy Birthday!"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-white border border-[#4B1F0F]/20 focus:outline-none focus:border-[#4B1F0F]"
                  />
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center gap-2 bg-white border border-[#4B1F0F]/20 rounded-xl px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-1.5 rounded-lg hover:bg-[#F3E6D2] cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center font-mono font-semibold text-sm tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, product.stockQty), q + 1))
                    }
                    className="p-1.5 rounded-lg hover:bg-[#F3E6D2] cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={outOfStock}
                  onClick={handleAdd}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-semibold hover:bg-[#3A170B] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {justAdded ? (
                    <>
                      <Check className="w-4 h-4 text-[#F5B82E]" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {outOfStock
                          ? copy.outOfStock
                          : `${copy.addToCart} · ₹${activeVariant.priceInr * quantity}`}
                      </span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
