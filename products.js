'use strict';

// Georgina Collections catalogue. Prices are in Kenyan shillings (whole KES).
// Photos are the store's own product shots pulled from the Georgina Collections
// WhatsApp group; the lookbook panels are used for editorial/category tiles.

const products = [
  {
    id: 'polo-navy-3',
    name: 'Classic Polo — Navy 3',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-navy-3.jpg',
    badge: 'Bestseller',
    description: 'A crisp navy polo with the signature 3 detail. Smart, comfortable and easy to style for any occasion.',
  },
  {
    id: 'polo-navy-stripe',
    name: 'Striped Polo — Navy',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-navy-stripe.jpg',
    badge: '',
    description: 'Fine white stripes on deep navy. A timeless, versatile polo that works with jeans or chinos.',
  },
  {
    id: 'polo-white',
    name: 'Classic Polo — White',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-white.jpg',
    badge: 'New',
    description: 'Clean, minimal and endlessly wearable. The white polo every wardrobe needs.',
  },
  {
    id: 'polo-pink',
    name: 'Classic Polo — Pink',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-pink.jpg',
    badge: '',
    description: 'A soft pink polo with a relaxed feel. Dress it up or down — it always lands well.',
  },
  {
    id: 'polo-blue-ana',
    name: 'Polo — Royal Blue',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-blue-ana.jpg',
    badge: '',
    description: 'Rich royal blue with a minimal chest mark. Bold without trying too hard.',
  },
  {
    id: 'polo-white-stripe',
    name: 'Striped Polo — White / Navy',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-white-stripe.jpg',
    badge: '',
    description: 'Navy and red stripes on a white base. A sporty, classic look that never expires.',
  },
  {
    id: 'polo-blue-heavy',
    name: 'Polo — Deep Blue',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-blue-heavy.jpg',
    badge: '',
    description: 'A deep blue polo with a clean, confident fit. Made for everyday wear.',
  },
  {
    id: 'polo-red-3',
    name: 'Polo — Red 3',
    category: 'Polo Shirts',
    price: 1800,
    image: '/products/polo-red-3.jpg',
    badge: '',
    description: 'Statement red with the number 3 detail. For the days you want to stand out.',
  },
  {
    id: 'tee-cloqs-navy',
    name: 'Classic Tee — Cloqs Navy',
    category: 'Classic T-Shirts',
    price: 1200,
    image: '/products/tee-cloqs-navy.jpg',
    badge: 'Bestseller',
    description: 'A navy everyday tee with a subtle Cloqs print. Simple, stylish, versatile.',
  },
  {
    id: 'tee-gecko-navy',
    name: 'Classic Tee — Gecko Navy',
    category: 'Classic T-Shirts',
    price: 1200,
    image: '/products/tee-gecko-navy.jpg',
    badge: '',
    description: 'Playful gecko graphic on a deep navy tee. Casual and full of character.',
  },
];

const categories = ['All', 'Polo Shirts', 'Classic T-Shirts'];

function findById(id) {
  return products.find((p) => p.id === id) || null;
}

module.exports = { products, categories, findById };
