// Georgina Collections catalogue.
//
// Model notes (ecommerce best practice):
// - `id` is a stable SKU, never derived from a display name; renaming a product
//   must not break a customer's cart or a Lago invoice.
// - `categoryId` is the canonical key; `category` is its display label.
// - `price` is a whole-number amount in KES (minor units are applied only when
//   the invoice is created inside gateway.ts).
// - `available: false` means the item is real but out of stock / awaiting photos;
//   the storefront shows a WhatsApp "Notify me" link and the checkout API refuses it.
// - `image: null` is allowed only when `available: false`.
// - `badge` is optional merchandising metadata; `description` is customer-facing.
//
// Own-brand photos live in public/products. Six representative stock photos are
// licensed (with attribution in public/product-attribution.json) and MUST be
// replaced with Paulah's own shots before the store is presented as final.

export interface ProductOptions {
  size?: string[];
  [key: string]: unknown;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  category: string;
  price: number;
  image: string | null;
  available?: boolean;
  comingSoon?: boolean;
  badge?: string;
  description?: string;
  stockPhoto?: boolean;
  sizes?: string[];
  options?: ProductOptions;
}

export interface CategoryDef {
  id: string;
  label: string;
  blurb: string;
}

export const currency = 'KES';

export const categoryDefs: CategoryDef[] = [
  { id: 'polos', label: 'Polo Shirts', blurb: 'Sharp, classic and endlessly wearable.' },
  { id: 'tees', label: 'Classic T-Shirts', blurb: 'Everyday staples with a little personality.' },
  { id: 'ladies-tops', label: "Ladies' Tops", blurb: 'Classy, comfy and easy to style.' },
  { id: 'bodysuits', label: 'Bodysuits', blurb: 'Smooth, flattering everyday layers.' },
  { id: 'bra-tops', label: 'Bra Tops', blurb: 'Soft support for every day.' },
  { id: 'crochet-tops', label: 'Crochet Tops', blurb: 'Handmade texture, effortless style.' },
  { id: 'crochet-accessories', label: 'Crochet Accessories', blurb: 'Handmade bags and finishing touches.' },
  { id: 'hoodies', label: 'Hoodies & Sweatpants', blurb: 'Cosy, relaxed and ready for anywhere.' },
];

export const products: Product[] = [
  // --- Polo shirts -------------------------------------------------------
  {
    id: 'GC-POLO-NVY3', name: 'Classic Polo — Navy 3', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-navy-3.jpg', badge: 'Bestseller', available: true,
    description: 'A crisp navy polo with the signature 3 detail. Smart, comfortable and easy to style for any occasion.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-NVYSTR', name: 'Striped Polo — Navy', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-navy-stripe.jpg', badge: '', available: true,
    description: 'Fine white stripes on deep navy. A timeless, versatile polo that works with jeans or chinos.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-WHT', name: 'Classic Polo — White', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-white.jpg', badge: 'New', available: true,
    description: 'Clean, minimal and endlessly wearable. The white polo every wardrobe needs.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-PNK', name: 'Classic Polo — Pink', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-pink.jpg', badge: '', available: true,
    description: 'A soft pink polo with a relaxed feel. Dress it up or down — it always lands well.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-RYL', name: 'Polo — Royal Blue', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-blue-ana.jpg', badge: '', available: true,
    description: 'Rich royal blue with a minimal chest mark. Bold without trying too hard.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-WHTSTR', name: 'Striped Polo — White / Navy', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-white-stripe.jpg', badge: '', available: true,
    description: 'Navy and red stripes on a white base. A sporty, classic look that never expires.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-DBL', name: 'Polo — Deep Blue', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-blue-heavy.jpg', badge: '', available: true,
    description: 'A deep blue polo with a clean, confident fit. Made for everyday wear.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-POLO-RED3', name: 'Polo — Red 3', categoryId: 'polos', category: 'Polo Shirts',
    price: 1800, image: '/products/polo-red-3.jpg', badge: '', available: true,
    description: 'Statement red with the number 3 detail. For the days you want to stand out.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },

  // --- Classic / unisex tees --------------------------------------------
  {
    id: 'GC-TEE-CLOQ', name: 'Classic Tee — Cloqs Navy', categoryId: 'tees', category: 'Classic T-Shirts',
    price: 1200, image: '/products/tee-cloqs-navy.jpg', badge: 'Bestseller', available: true,
    description: 'A navy everyday tee with a subtle Cloqs print. Simple, stylish, versatile.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-TEE-GECKO', name: 'Classic Tee — Gecko Navy', categoryId: 'tees', category: 'Classic T-Shirts',
    price: 1200, image: '/products/tee-gecko-navy.jpg', badge: '', available: true,
    description: 'Playful gecko graphic on a deep navy tee. Casual and full of character.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },

  // --- Ladies' tops ------------------------------------------------------
  // Real shop photos from the group (Nov 27 drop), prices from the captions.
  {
    id: 'GC-LADY-01', name: "Ribbed Tee — White / Red Stripe", categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 300, image: '/products/lady-stripe-red-white-300.jpg', badge: 'Bestseller', available: true,
    description: 'A fitted ribbed tee with a red and navy stripe band. Fresh, sporty and easy to wear.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-LADY-02', name: 'Ribbed Tee — Soft Pink', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 250, image: '/products/lady-pink-ribbed-250.jpg', badge: '', available: true,
    description: 'A soft pink ribbed top with a gently flared sleeve — effortless everyday style.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-LADY-03', name: 'Ribbed Tee — Pink “Whatever”', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 250, image: '/products/lady-pink-whatever-250.jpg', badge: 'New', available: true,
    description: 'A playful pink ribbed tee with a small Whatever print. Casual and full of attitude.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-LADY-04', name: 'Ruched Top — Emerald Green', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 300, image: '/products/lady-green-ruched-300.jpg', badge: 'New', available: true,
    description: 'A deep green ruched long-sleeve top with a tie front. Flattering and statement-making.',
    options: { size: ['S', 'M', 'L'] },
  },
  {
    id: 'GC-LADY-05', name: 'Long-Sleeve Top — Mauve', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 300, image: '/products/lady-mauve-long-300.jpg', badge: '', available: true,
    description: 'A soft mauve ribbed long-sleeve top — clean, simple and endlessly wearable.',
    options: { size: ['S', 'M', 'L'] },
  },
  {
    id: 'GC-LADY-06', name: 'Wrap Top — Warm Peach', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 250, image: '/products/lady-orange-wrap-250.jpg', badge: 'New', available: true,
    description: 'A warm peach wrap-style top with a tie front. Flattering, comfortable and easy to style.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-LADY-07', name: 'Printed Tee — Pink Leopard', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 250, image: '/products/lady-leopard-print-250.jpg', badge: '', available: true,
    description: 'A soft pink leopard-print tee with a relaxed fit. A little bold, a lot of fun.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-LADY-08', name: 'Wrap Top — Dragon Print', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 300, image: '/products/lady-dragon-print-300.jpg', badge: 'New', available: true,
    description: 'A statement black long-sleeve top with a white dragon print and side tie detail.',
    options: { size: ['S', 'M', 'L'] },
  },
  {
    id: 'GC-LADY-09', name: 'Off-Shoulder Top — Floral', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 300, image: '/products/lady-floral-offshoulder-300.jpg', badge: '', available: true,
    description: 'A floral off-shoulder top with a soft drape. Pretty, relaxed and ready for any outing.',
    options: { size: ['S', 'M', 'L'] },
  },
  {
    id: 'GC-LADY-10', name: 'Tee — Pink Soda', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 250, image: '/products/lady-pink-soda-250.jpg', badge: '', available: true,
    description: 'A crisp white tee with a Pink Soda print — casual, clean and full of personality.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },

  // --- Bodysuits ---------------------------------------------------------
  {
    id: 'GC-BODY-CLS', name: 'Classic Everyday Bodysuit', categoryId: 'bodysuits', category: 'Bodysuits',
    price: 250, image: '/products/bodysuit-classic.jpg', badge: 'Representative photo', available: true,
    description: 'A smooth, flattering bodysuit that stays tucked and works with jeans, trousers or skirts.',
    options: { size: ['S', 'M', 'L', 'XL'] },
    stockPhoto: true,
  },

  // --- Bra tops ----------------------------------------------------------
  {
    id: 'GC-BRA-CMP', name: 'Ruched Bra Top — Tan', categoryId: 'bra-tops', category: 'Bra Tops',
    price: 250, image: '/products/bra-top-tan-ruched-250.jpg', badge: 'New', available: true,
    description: 'A soft tan ruched bra top with side ties — comfy, supportive and easy to layer.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },

  // --- Crochet tops ------------------------------------------------------
  {
    id: 'GC-CRO-HALT', name: 'Crochet Halter Top', categoryId: 'crochet-tops', category: 'Crochet Tops',
    price: 350, image: '/products/crochet-halter.jpg', badge: 'Representative photo', available: true,
    description: 'Handmade-style crochet texture for warm days and relaxed, layered looks.',
    options: { size: ['S', 'M', 'L'] },
    stockPhoto: true,
  },
  {
    id: 'GC-CRO-COWL', name: 'Crochet Cowl Top', categoryId: 'crochet-tops', category: 'Crochet Tops',
    price: 450, image: '/products/crochet-cowl.jpg', badge: 'Representative photo', available: true,
    description: 'A cosy crochet piece with a soft drape — a statement layer for cooler evenings.',
    options: { size: ['S', 'M', 'L'] },
    stockPhoto: true,
  },

  // --- Crochet accessories ----------------------------------------------
  {
    id: 'GC-CRO-TOTE', name: 'Handmade Crochet Tote', categoryId: 'crochet-accessories', category: 'Crochet Accessories',
    price: 450, image: '/products/crochet-tote.jpg', badge: 'Representative photo', available: true,
    description: 'Roomy, sturdy and full of character — a handmade tote that carries your essentials in style.',
    options: {},
    stockPhoto: true,
  },

  // --- Hoodies & sweatpants ---------------------------------------------
  {
    id: 'GC-HOD-CLS', name: 'Classic Hoodie Jumper', categoryId: 'hoodies', category: 'Hoodies & Sweatpants',
    price: 450, image: '/products/hoodie-classic.jpg', badge: 'Representative photo', available: true,
    description: 'A warm, comfy hoodie for chilly days and laid-back weekends.',
    options: { size: ['S', 'M', 'L', 'XL'] },
    stockPhoto: true,
  },

  // --- More items documented in the group (Oct/Nov drops) ---------------
  // The original media links expired; these use clean "Notify me" tiles until
  // Paulah sends photos. Prices come from group captions where stated.
  {
    id: 'GC-CRO-SHRUG', name: 'Crochet Mesh Shrug', categoryId: 'crochet-tops', category: 'Crochet Tops',
    price: 350, image: null, badge: 'Coming soon', available: false,
    description: 'A light handmade crochet mesh shrug — the perfect layering piece for any outfit.',
    options: { size: ['S', 'M', 'L'] },
  },
  {
    id: 'GC-CRO-RUFFLE', name: 'Crochet Ruffle Hat', categoryId: 'crochet-accessories', category: 'Crochet Accessories',
    price: 250, image: null, badge: 'Coming soon', available: false,
    description: 'A cute handmade crochet ruffle hat — playful, classy and made with love.',
    options: {},
  },
  {
    id: 'GC-CRO-BEANIE', name: 'Handmade Crochet Beanie', categoryId: 'crochet-accessories', category: 'Crochet Accessories',
    price: 250, image: null, badge: 'Coming soon', available: false,
    description: 'A soft handmade crochet beanie — simple, stylish and warm.',
    options: {},
  },
  {
    id: 'GC-CRO-HANDBAG', name: 'Classy Crochet Handbag', categoryId: 'crochet-accessories', category: 'Crochet Accessories',
    price: 450, image: null, badge: 'Coming soon', available: false,
    description: 'A classy handmade crochet handbag — elegant, roomy and full of character.',
    options: {},
  },
  {
    id: 'GC-TEE-UNISEX', name: 'Unisex Classic Tee', categoryId: 'tees', category: 'Classic T-Shirts',
    price: 300, image: null, badge: 'Coming soon', available: false,
    description: 'A relaxed unisex tee for ladies and gents — comfy, affordable and easy to style.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-TOP-CROP', name: 'Crop Fitted Top', categoryId: 'ladies-tops', category: "Ladies' Tops",
    price: 250, image: null, badge: 'Coming soon', available: false,
    description: 'A fitted crop top with a flattering cut — casual, comfy and full of attitude.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-SWP-WIDE', name: 'Wide-Leg Sweatpants', categoryId: 'hoodies', category: 'Hoodies & Sweatpants',
    price: 540, image: null, badge: 'Coming soon', available: false,
    description: 'Elegant wide-leg sweatpants — comfy, stylish and made for everyday wear.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
  {
    id: 'GC-BOD-CHIC', name: 'Chic Everyday Bodysuit', categoryId: 'bodysuits', category: 'Bodysuits',
    price: 250, image: null, badge: 'Coming soon', available: false,
    description: 'A comfy, classy bodysuit — KSh 250 each, perfect for everyday looks.',
    options: { size: ['S', 'M', 'L', 'XL'] },
  },
];

// Canonical ordering: All first, then categoryDefs order.
export const categories: string[] = ['All', ...categoryDefs.map((c) => c.label)];

export function findById(id: string): Product | null {
  return products.find((p) => p.id === id) || null;
}

export function findCategoryById(id: string): CategoryDef | null {
  return categoryDefs.find((c) => c.id === id) || null;
}

export function formatPrice(kes: number): string {
  return `${currency} ${Number(kes).toLocaleString('en-KE')}`;
}
