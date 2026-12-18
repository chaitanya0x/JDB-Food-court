import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  businessSettings,
  categories,
  coupons,
  customerReviews,
  products,
  promotions,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ value: settingsCount }] = await db.select({ value: count() }).from(businessSettings);
  if (settingsCount === 0) {
    await db.insert(businessSettings).values({
      shopName: 'JDB Bakery and Food Stall',
      tagline: 'Taste the Happiness!',
      ownerName: 'K. Durga Rao Garu',
      shopAddress: 'Duggirala Center, Eluru, Andhra Pradesh, India (Editable in Admin Settings)',
      nearbyLandmarks: 'Duggirala Center Junction · Eluru Main Road',
      googleMapsUrl: 'https://maps.app.goo.gl/dEZ6BeWVtnhQYJTw7',
      shopLat: 16.7107,
      shopLng: 81.0952,
      freeDeliveryRadiusKm: 3,
      extraKmRateInr: 8,
      whatsappNumber: '+91 90008 12617',
      businessEmail: 'heychaitanya.1@gmail.com',
      openingHours: 'Daily: 8:00 AM – 10:30 PM',
      gstPercent: 5,
      codEnabled: true,
      announcementText:
        'Open Daily 8:00 AM – 10:30 PM at Duggirala Center, Eluru — Come directly & visit our store! Free Cash on Delivery ≤ 3 km',
    });
  }

  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  if (catCount === 0) {
    const insertedCategories = await db
      .insert(categories)
      .values([
        {
          slug: 'cakes',
          nameEn: 'Cakes',
          nameTe: 'కేకులు',
          nameHi: 'केक',
          description: 'Normal, Cool, Birthday, Anniversary, Ice Cream & Custom Cakes',
          sortOrder: 1,
        },
        {
          slug: 'bakery-items',
          nameEn: 'Bakery Items & Puffs',
          nameTe: 'బేకరీ ఐటమ్స్ & పఫ్స్',
          nameHi: 'बेकरी आइटम और पफ',
          description: 'Butter Rolls, Cream & Milk Buns, Chicken/Egg/Veg Puffs, Cookies & Bread',
          sortOrder: 2,
        },
        {
          slug: 'snacks',
          nameEn: 'Hot & Evening Snacks',
          nameTe: 'హాట్ & ఈవెనింగ్ స్నాక్స్',
          nameHi: 'गरम और शाम के स्नैक्स',
          description: 'Fresh Savoury Chips, Mixture & Evening Bakery Snacks',
          sortOrder: 3,
        },
        {
          slug: 'beverages',
          nameEn: 'Beverages & Ice Creams',
          nameTe: 'కూల్ డ్రింక్స్ & ఐస్ క్రీమ్స్',
          nameHi: 'कोल्ड ड्रिंक्स और आइसक्रीम',
          description: 'Soft Drinks, Fresh Juices, Milkshakes & Arun Ice Creams',
          sortOrder: 4,
        },
        {
          slug: 'sweets-hots',
          nameEn: 'Sweets & Hots',
          nameTe: 'స్వీట్స్ & హాట్స్',
          nameHi: 'मिठाइयाँ और नमकीन',
          description: 'Traditional Andhra Sweets, Boondi Laddu, Murukku & Savouries',
          sortOrder: 5,
        },
        {
          slug: 'additional-products',
          nameEn: 'Pickles & Party Supplies',
          nameTe: 'పచ్చళ్లు & పార్టీ సామాగ్రి',
          nameHi: 'अचार और पार्टी का सामान',
          description: 'Seethamma Pickles, Candles, Cake Toppers, Spray & Party Packs',
          sortOrder: 6,
        },
      ])
      .returning();

    const catMap = Object.fromEntries(insertedCategories.map((c) => [c.slug, c.id]));

    await db.insert(products).values([
      {
        categoryId: catMap['cakes'],
        slug: 'classic-normal-cake',
        nameEn: 'Classic Normal Sponge Cake',
        nameTe: 'క్లాసిక్ నార్మల్ స్పాంజ్ కేక్',
        nameHi: 'क्लासिक नॉर्मल स्पंज केक',
        descriptionEn: 'Soft freshly baked vanilla & buttercream sponge cake starting at ₹150 for ½ kg (Editable Demo Rate).',
        descriptionTe: 'తాజా వెనిలా & బటర్ క్రీమ్ స్పాంజ్ కేక్, ½ కిలో ₹150 నుండి ప్రారంభం.',
        descriptionHi: 'ताज़ा बेक्ड वनीला और बटरक्रीम स्पंज केक, ½ किलो ₹150 से शुरू।',
        priceInr: 150,
        unitLabel: '½ kg (Starting)',
        stockQty: 18,
        lowStockThreshold: 5,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
        isFeatured: true,
        isTodaysSpecial: true,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: '½ kg', priceInr: 150 },
          { label: '1 kg', priceInr: 290 },
          { label: '2 kg', priceInr: 560 },
        ]),
      },
      {
        categoryId: catMap['cakes'],
        slug: 'signature-cool-cake',
        nameEn: 'Chilled Cool Cake (Black Forest / Pineapple)',
        nameTe: 'చల్లని కూల్ కేక్ (బ్లాక్ ఫారెస్ట్ / పైనాపిల్)',
        nameHi: 'चिल्ड कूल केक (ब्लैक फ़ॉरेस्ट / पाइनएप्पल)',
        descriptionEn: 'Rich whipped-cream layered cool cake chilled to perfection, starting at ₹300 for ½ kg (Editable Demo Rate).',
        descriptionTe: 'విప్డ్ క్రీమ్ లేయర్లతో తయారు చేసిన కూల్ కేక్, ½ కిలో ₹300 నుండి.',
        descriptionHi: 'रिच व्हीप्ड-क्रीम लेयर्ड कूल केक, ½ किलो ₹300 से शुरू।',
        priceInr: 300,
        unitLabel: '½ kg (Starting)',
        stockQty: 14,
        lowStockThreshold: 4,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
        isFeatured: true,
        isTodaysSpecial: true,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: '½ kg Pineapple', priceInr: 300 },
          { label: '½ kg Chocolate Truffle', priceInr: 350 },
          { label: '1 kg Cool Cake', priceInr: 580 },
        ]),
      },
      {
        categoryId: catMap['cakes'],
        slug: 'custom-theme-birthday-cake',
        nameEn: 'Custom Theme Birthday Cake (Cartoon / Car / Floral)',
        nameTe: 'కస్టమ్ థీమ్ బర్త్‌డే కేక్ (కార్టూన్ / కారు)',
        nameHi: 'कस्टम थीम बर्थडे केक (कार्टून / कार)',
        descriptionEn: 'Hand-piped Doraemon, racing car, or floral celebration cakes crafted at JDB Bakery (Editable Demo Rate).',
        descriptionTe: 'డోరేమాన్, కార్, మరియు ఫ్లోరల్ డిజైన్ పుట్టినరోజు కేకులు.',
        descriptionHi: 'डोरेमोन, रेसिंग कार और फ्लोरल डिज़ाइन बर्थडे केक।',
        priceInr: 650,
        unitLabel: '1 kg Theme',
        stockQty: 8,
        lowStockThreshold: 3,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
        isFeatured: true,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: '1 kg Theme', priceInr: 650 },
          { label: '1.5 kg Theme', priceInr: 950 },
          { label: '2 kg Grand', priceInr: 1250 },
        ]),
      },
      {
        categoryId: catMap['cakes'],
        slug: 'royal-anniversary-heart-cake',
        nameEn: 'Three-Tier Heart Anniversary & Special Occasion Cake',
        nameTe: 'మూడు అంతస్తుల హార్ట్ యానివర్సరీ కేక్',
        nameHi: 'थ्री-टियर हार्ट एनिवर्सरी केक',
        descriptionEn: 'Showstopper multi-tier red and white heart fondant celebration cake made to order (Editable Demo Rate).',
        descriptionTe: 'పెళ్లిరోజు మరియు ప్రత్యేక వేడుకల కోసం ప్రత్యేకమైన త్రీ-టైర్ హార్ట్ కేక్.',
        descriptionHi: 'सालगिरह और खास अवसरों के लिए तीन-मंजिला हार्ट केक।',
        priceInr: 1800,
        unitLabel: '3 kg Tiered',
        stockQty: 5,
        lowStockThreshold: 2,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.26_PM_34f565da.jpeg',
        isFeatured: true,
        isTodaysSpecial: true,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: '2 kg Double Tier', priceInr: 1300 },
          { label: '3 kg Triple Tier', priceInr: 1800 },
        ]),
      },
      {
        categoryId: catMap['cakes'],
        slug: 'ice-cream-cake',
        nameEn: 'Creamy Ice Cream Cake',
        nameTe: 'క్రీమీ ఐస్ క్రీమ్ కేక్',
        nameHi: 'क्रीमी आइसक्रीम केक',
        descriptionEn: 'Frozen layered ice cream and sponge delight starting at ₹300 (Editable Demo Rate).',
        descriptionTe: 'చల్లని ఐస్ క్రీమ్ మరియు స్పాంజ్ లేయర్ కేక్ ₹300 నుండి.',
        descriptionHi: 'फ्रोज़न आइसक्रीम और स्पंज लेयर केक ₹300 से शुरू।',
        priceInr: 300,
        unitLabel: '½ kg (Starting)',
        stockQty: 10,
        lowStockThreshold: 3,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
        isFeatured: false,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: '½ kg', priceInr: 300 },
          { label: '1 kg', priceInr: 590 },
        ]),
      },
      {
        categoryId: catMap['bakery-items'],
        slug: 'hot-egg-curry-puff',
        nameEn: 'Hot Egg Curry Puff & Veg / Chicken Puffs',
        nameTe: 'హాట్ ఎగ్ కర్రీ పఫ్ / వెజ్ / చికెన్ పఫ్',
        nameHi: 'गरम एग करी पफ / वेज / चिकन पफ',
        descriptionEn: 'Flaky golden puff pastry baked fresh with spiced Eluru masala filling (Editable Demo Rate).',
        descriptionTe: 'క్రిస్పీ లేయర్లతో వేడి వేడి ఎగ్, వెజ్ మరియు చికెన్ పఫ్స్.',
        descriptionHi: 'ताज़ा बेक्ड क्रिस्पी एग, वेज और चिकन पफ।',
        priceInr: 25,
        unitLabel: '1 Piece',
        stockQty: 45,
        lowStockThreshold: 10,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.27_PM_b869fb8f.jpeg',
        isFeatured: true,
        isTodaysSpecial: true,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: 'Veg Puff', priceInr: 20 },
          { label: 'Egg Curry Puff', priceInr: 25 },
          { label: 'Chicken Puff', priceInr: 35 },
        ]),
      },
      {
        categoryId: catMap['bakery-items'],
        slug: 'iyengar-butter-rolls-buns',
        nameEn: 'Special Butter Rolls, Cream Buns & Milk Bread',
        nameTe: 'స్పెషల్ బటర్ రోల్స్, క్రీమ్ బన్స్ & మిల్క్ బ్రెడ్',
        nameHi: 'स्पेशल बटर रोल्स, क्रीम बन और मिल्क ब्रेड',
        descriptionEn: 'Soft bakery butter rolls, sweet buns, cream buns, cookies, and fresh loaves (Editable Demo Rate).',
        descriptionTe: 'మెత్తని బటర్ రోల్స్, క్రీమ్ బన్స్, మిల్క్ బన్స్ మరియు బిస్కెట్లు.',
        descriptionHi: 'नरम बटर रोल्स, क्रीम बन, मिल्क बन और कुकीज़।',
        priceInr: 40,
        unitLabel: 'Pack of 2',
        stockQty: 30,
        lowStockThreshold: 8,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
        isFeatured: false,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: 'Cream Bun (2 pcs)', priceInr: 40 },
          { label: 'Butter Roll (2 pcs)', priceInr: 50 },
          { label: 'Fresh Milk Bread', priceInr: 45 },
        ]),
      },
      {
        categoryId: catMap['snacks'],
        slug: 'crispy-chips-evening-snacks',
        nameEn: 'Crispy Potato Chips & Evening Mixture Pack',
        nameTe: 'క్రిస్పీ చిప్స్ & ఈవెనింగ్ మిక్చర్ ప్యాక్',
        nameHi: 'क्रिस्पी चिप्स और इवनिंग मिक्सचर पैक',
        descriptionEn: 'Crunchy golden chips, hot mixture, and fresh evening savoury snacks (Editable Demo Rate).',
        descriptionTe: 'సాయంత్రం స్నాక్స్ కోసం కరకరలాడే చిప్స్ మరియు హాట్ మిక్చర్.',
        descriptionHi: 'शाम की चाय के साथ क्रिस्पी चिप्स और नमकीन मिक्सचर।',
        priceInr: 50,
        unitLabel: '200g Pack',
        stockQty: 35,
        lowStockThreshold: 8,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
        isFeatured: false,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: 'Salted Chips 200g', priceInr: 50 },
          { label: 'Spicy Mixture 250g', priceInr: 65 },
        ]),
      },
      {
        categoryId: catMap['beverages'],
        slug: 'chilled-soft-drinks-milkshakes',
        nameEn: 'Chilled Soft Drinks, Milkshakes & Arun Ice Creams',
        nameTe: 'కూల్ డ్రింక్స్, మిల్క్ షేక్స్ & అరుణ్ ఐస్ క్రీమ్స్',
        nameHi: 'कोल्ड ड्रिंक्स, मिल्कशेक और अरुण आइसक्रीम',
        descriptionEn: 'Ice-cold cans, Thums Up, fresh juices, thick milkshakes, and Arun Ice Cream cups/cones (Editable Demo Rate).',
        descriptionTe: 'చల్లని కూల్ డ్రింక్స్, మిల్క్ షేక్స్ మరియు అరుణ్ ఐస్ క్రీమ్స్.',
        descriptionHi: 'ठंडे सॉफ्ट ड्रिंक्स, मिल्कशेक और अरुण आइसक्रीम।',
        priceInr: 40,
        unitLabel: '300ml Can / Cup',
        stockQty: 50,
        lowStockThreshold: 12,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
        isFeatured: false,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: 'Soft Drink Can', priceInr: 40 },
          { label: 'Thick Milkshake', priceInr: 80 },
          { label: 'Arun Ice Cream Tub', priceInr: 120 },
        ]),
      },
      {
        categoryId: catMap['sweets-hots'],
        slug: 'andhra-boondi-laddu-murukku',
        nameEn: 'Traditional Boondi Laddu & Crunchy Murukku Combo',
        nameTe: 'బూందీ లడ్డు & కరకరలాడే మురుకులు',
        nameHi: 'पारंपरिक बूंदी लड्डू और मुरुक्कु कॉम्बो',
        descriptionEn: 'Authentic Andhra sweets, sesame chikki, boondi balls, and crunchy savoury rings (Editable Demo Rate).',
        descriptionTe: 'సంప్రదాయ ఆంధ్రా బూందీ లడ్డు, నువ్వుల ఉండలు మరియు మురుకులు.',
        descriptionHi: 'पारंपरिक आंध्र बूंदी लड्डू, तिल पट्टी और कुरकुरे मुरुक्कु।',
        priceInr: 120,
        unitLabel: '250g Pack',
        stockQty: 26,
        lowStockThreshold: 6,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM_16fa6f37.jpeg',
        isFeatured: true,
        isTodaysSpecial: true,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: '250g Pack', priceInr: 120 },
          { label: '500g Box', priceInr: 230 },
        ]),
      },
      {
        categoryId: catMap['additional-products'],
        slug: 'seethamma-andhra-pickles',
        nameEn: 'Seethamma Special Homemade Pickles (Avakaya / Royya / Allam)',
        nameTe: 'సీతమ్మ స్పెషల్ పచ్చళ్లు (మామిడి / రొయ్య / అల్లం / వంకాయ)',
        nameHi: 'सीतम्मा स्पेशल घर का अचार (आम / झींगा / अदरक)',
        descriptionEn: 'Authentic Andhra pickle jars stocked fresh at JDB Bakery: Mamidi, Allam, Vankaya, Kakarakaya, Usiri & Royya (Editable Demo Rate).',
        descriptionTe: 'సీతమ్మ స్పెషల్ వంకాయ, కాకరకాయ, రొయ్య, అల్లం, ఉసిరి, మామిడి, నిమ్మకాయ పచ్చళ్లు.',
        descriptionHi: 'सीतम्मा स्पेशल आम, अदरक, आँवला, बैंगन और प्रॉन अचार।',
        priceInr: 180,
        unitLabel: '300g Jar',
        stockQty: 24,
        lowStockThreshold: 5,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.25_PM__1__a245a15f.jpeg',
        isFeatured: true,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: 'Mamidi / Allam / Usiri (300g)', priceInr: 180 },
          { label: 'Vankaya / Kakarakaya (300g)', priceInr: 180 },
          { label: 'Royya Special Pickle (300g)', priceInr: 280 },
        ]),
      },
      {
        categoryId: catMap['additional-products'],
        slug: 'birthday-party-pack-toppers',
        nameEn: 'Birthday Party Pack (Cake Toppers, Snow Spray & Candles)',
        nameTe: 'బర్త్‌డే పార్టీ ప్యాక్ (కేక్ టాపర్స్, స్ప్రే & క్యాండిల్స్)',
        nameHi: 'बर्थडे पार्टी पैक (केक टॉपर, स्नो स्प्रे और मोमबत्ती)',
        descriptionEn: 'Complete birthday decoration accessories: acrylic cake toppers, party snow spray, magic candles & disposable plates (Editable Demo Rate).',
        descriptionTe: 'కేక్ టాపర్స్, పార్టీ స్నో స్ప్రే, క్యాండిల్స్ మరియు బర్త్‌డే డెకరేషన్స్.',
        descriptionHi: 'केक टॉपर, स्नो स्प्रे, कैंडल्स और बर्थडे डेकोरेशन पैक।',
        priceInr: 150,
        unitLabel: 'Combo Pack',
        stockQty: 22,
        lowStockThreshold: 5,
        imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.26_PM_34f565da.jpeg',
        isFeatured: false,
        isTodaysSpecial: false,
        isDemoData: true,
        variantsJson: JSON.stringify([
          { label: 'Topper + Candles Pack', priceInr: 150 },
          { label: 'Full Party Decoration Kit', priceInr: 320 },
        ]),
      },
    ]);
  }

  const [{ value: couponCount }] = await db.select({ value: count() }).from(coupons);
  if (couponCount === 0) {
    await db.insert(coupons).values([
      {
        code: 'JDBWELCOME',
        discountType: 'percent',
        discountValue: 10,
        minOrderInr: 250,
        maxDiscountInr: 150,
        isActive: true,
      },
      {
        code: 'ELURU50',
        discountType: 'flat',
        discountValue: 50,
        minOrderInr: 500,
        maxDiscountInr: 50,
        isActive: true,
      },
    ]);
  }

  const [{ value: promoCount }] = await db.select({ value: count() }).from(promotions);
  if (promoCount === 0) {
    await db.insert(promotions).values([
      {
        titleEn: 'Birthday Cool Cake + Party Pack Combo',
        titleTe: 'బర్త్‌డే కూల్ కేక్ + పార్టీ ప్యాక్ కాంబో',
        titleHi: 'बर्थडे कूल केक + पार्टी पैक कॉम्बो',
        subtitle: '1 kg Chilled Cool Cake + Snow Spray + Candles + Cake Topper — Free 3 km Delivery in Eluru',
        promoType: 'birthday',
        bannerImageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.24_PM_461405c5.jpeg',
        badgeText: 'Birthday Special',
        startsAt: '2026-01-01',
        endsAt: '2027-12-31',
        isActive: true,
        showOnTv: true,
      },
      {
        titleEn: 'Evening Puffs & Soft Drink Deal',
        titleTe: 'ఈవెనింగ్ పఫ్స్ & కూల్ డ్రింక్ డీల్',
        titleHi: 'शाम के पफ और कोल्ड ड्रिंक डील',
        subtitle: 'Use code JDBWELCOME for 10% off orders above ₹250 · Freshly baked at 4 PM daily',
        promoType: 'combo',
        bannerImageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-18_at_1.41.27_PM_b869fb8f.jpeg',
        badgeText: 'Evening Combo',
        startsAt: '2026-01-01',
        endsAt: '2027-12-31',
        isActive: true,
        showOnTv: true,
      },
    ]);
  }

  const [{ value: reviewCount }] = await db.select({ value: count() }).from(customerReviews);
  if (reviewCount === 0) {
    await db.insert(customerReviews).values([
      {
        customerName: 'Srinivas Rao M.',
        location: 'Powerpet, Eluru',
        rating: 5,
        comment:
          'Ordered a 2 kg Doraemon cool cake for my son’s birthday. K. Durga Rao Garu delivered right on time with Cash on Delivery and everyone loved the fresh cream!',
        isApproved: true,
      },
      {
        customerName: 'Lakshmi Narayana K.',
        location: 'Duggirala Center, Eluru',
        rating: 5,
        comment:
          'Best egg puffs and butter rolls in Eluru! Plus we always pick up Seethamma Avakaya and Allam pickle jars from JDB.',
        isApproved: true,
      },
      {
        customerName: 'Prathyusha V.',
        location: 'RR Pet, Eluru',
        rating: 5,
        comment:
          'The custom heart anniversary cake looked exactly like our reference photo. Very reasonable rates and polite service.',
        isApproved: true,
      },
    ]);
  }
}
