'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCheckout } = require('../server');
const {
  products, categories, categoryDefs, findById, findCategoryById, formatPrice, currency,
} = require('../products');
const fs = require('node:fs');
const path = require('node:path');

const available = products.filter((p) => p.available !== false && !p.comingSoon);

test('catalogue identity & pricing invariants', () => {
  const ids = products.map((p) => p.id);
  assert.equal(new Set(ids).size, products.length, 'SKUs must be unique');
  for (const p of products) {
    assert.match(p.id, /^GC-[A-Z0-9-]+$/, `non-standard SKU ${p.id}`);
    assert.ok(p.name && typeof p.name === 'string', `bad name on ${p.id}`);
    assert.ok(p.description && typeof p.description === 'string', `bad description on ${p.id}`);
    assert.ok(Number.isInteger(p.price) && p.price >= 100 && p.price <= 500000, `bad price on ${p.id}`);
    assert.ok(findById(p.id), `findById failed for ${p.id}`);
  }
  assert.equal(findById('nope'), null);
  assert.equal(currency, 'KES');
  assert.match(formatPrice(1800), /KES[\s\u00a0]?1,?800/);
});

test('category taxonomy is canonical and ordered', () => {
  assert.equal(categories[0], 'All');
  assert.deepEqual(categories.slice(1), categoryDefs.map((c) => c.label));
  const ids = new Set(categoryDefs.map((c) => c.id));
  const labels = new Set(categoryDefs.map((c) => c.label));
  for (const p of products) {
    assert.ok(ids.has(p.categoryId), `bad categoryId ${p.categoryId} on ${p.id}`);
    assert.ok(labels.has(p.category), `bad category label ${p.category} on ${p.id}`);
    assert.ok(findCategoryById(p.categoryId), `findCategoryById failed for ${p.id}`);
    const def = findCategoryById(p.categoryId);
    assert.equal(def.label, p.category, `category label mismatch on ${p.id}`);
  }
  // Every category should have at least one item.
  for (const c of categoryDefs) {
    assert.ok(products.some((p) => p.categoryId === c.id), `empty category ${c.id}`);
  }
});

test('photo & availability contract', () => {
  for (const p of products) {
    if (p.available === false || p.comingSoon) {
      assert.equal(p.image, null, `unavailable ${p.id} should have null image`);
      continue;
    }
    assert.ok(typeof p.image === 'string' && p.image.startsWith('/products/'), `bad image on ${p.id}`);
    if (p.stockPhoto) {
      assert.match(p.badge, /Representative/i, `stock photo ${p.id} must disclose it`);
    }
  }
});

test('checkout accepts valid carts and computes totals', () => {
  const r = validateCheckout({ items: [{ id: products[0].id, quantity: 2 }], method: 'mpesa', contact: '0712345678' });
  assert.equal(typeof r, 'object');
  assert.equal(r.total, products[0].price * 2);
  assert.equal(r.method, 'mpesa');
  const a = available[0], b = available[1] || available[0];
  const multi = validateCheckout({ items: [{ id: a.id, quantity: 2 }, { id: b.id, quantity: 3 }], method: 'mpesa', contact: '0712345678' });
  assert.equal(typeof multi, 'object');
  assert.equal(multi.total, a.price * 2 + b.price * 3);
});

test('invalid carts rejected', () => {
  assert.equal(typeof validateCheckout({ items: [] }), 'string');
  assert.equal(typeof validateCheckout({ items: [{ id: 'nope', quantity: 1 }], contact: '0712345678' }), 'string');
  assert.equal(typeof validateCheckout({ items: [{ id: products[0].id, quantity: 0 }], contact: '0712345678' }), 'string');
  assert.equal(typeof validateCheckout({ items: [{ id: products[0].id, quantity: 100 }], contact: '0712345678' }), 'string');
});

test('method-specific contact validation', () => {
  const items = [{ id: products[0].id, quantity: 1 }];
  assert.equal(typeof validateCheckout({ items, method: 'mpesa', contact: 'abc' }), 'string');
  assert.equal(typeof validateCheckout({ items, method: 'paystack', contact: '0712345678' }), 'string');
  assert.equal(typeof validateCheckout({ items, method: 'paystack', contact: 'buyer@example.com' }), 'object');
});

test('unavailable items never start checkout (incl. mixed carts)', () => {
  // No product is permanently unavailable right now, so flip a real SKU
  // temporarily to exercise the guard, then restore it.
  const subject = available[0];
  const original = subject.available;
  subject.available = false;
  try {
    assert.equal(typeof validateCheckout({ items: [{ id: subject.id, quantity: 1 }], contact: '0712345678' }), 'string');
    const normal = available[1] || available[0];
    const mixed = validateCheckout({ items: [{ id: normal.id, quantity: 1 }, { id: subject.id, quantity: 1 }], contact: '0712345678' });
    assert.equal(typeof mixed, 'string');
    assert.match(mixed, /not available yet/);
    // Legacy comingSoon flag must be refused too (old cached carts).
    subject.available = true;
    subject.comingSoon = true;
    assert.match(validateCheckout({ items: [{ id: subject.id, quantity: 1 }], contact: '0712345678' }), /not available yet/);
  } finally {
    subject.available = original;
    delete subject.comingSoon;
  }
});

test('no dangling product images', () => {
  for (const p of products) {
    if (typeof p.image !== 'string') continue;
    const f = path.join(__dirname, '..', 'public', 'products', path.basename(p.image));
    assert.ok(fs.existsSync(f), `missing file for ${p.id}: ${f}`);
  }
});

test('stock-photo attributions are recorded', () => {
  const attr = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'product-attribution.json'), 'utf8'));
  const files = new Set(attr.images.map((x) => x.file));
  for (const p of products.filter((x) => x.stockPhoto)) {
    assert.ok(files.has(path.basename(p.image)), `missing attribution for ${p.id}`);
  }
});
