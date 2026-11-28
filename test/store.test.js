'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCheckout } = require('../server');
const { products, categories, findById } = require('../products');
const fs = require('node:fs');
const path = require('node:path');

test('catalogue has unique ids and positive prices', () => {
  const ids = products.map(p => p.id);
  assert.equal(new Set(ids).size, products.length);
  for (const p of products) assert.ok(p.price > 0 && (p.comingSoon ? p.image == null : p.image.startsWith('/products/')));
  assert.ok(findById(ids[0]));
  assert.equal(findById('nope'), null);
});

test('valid checkout accepted', () => {
  const r = validateCheckout({ items: [{ id: products[0].id, quantity: 2 }], method: 'mpesa', contact: '0712345678' });
  assert.equal(typeof r, 'object');
  assert.equal(r.total, products[0].price * 2);
  assert.equal(r.method, 'mpesa');
});

test('invalid carts rejected', () => {
  assert.equal(typeof validateCheckout({ items: [] }), 'string');
  assert.equal(typeof validateCheckout({ items: [{ id: 'nope', quantity: 1 }], contact: '0712345678' }), 'string');
  assert.equal(typeof validateCheckout({ items: [{ id: products[0].id, quantity: 0 }], contact: '0712345678' }), 'string');
});

test('method-specific contact validation', () => {
  const items = [{ id: products[0].id, quantity: 1 }];
  assert.equal(typeof validateCheckout({ items, method: 'mpesa', contact: 'abc' }), 'string');
  assert.equal(typeof validateCheckout({ items, method: 'paystack', contact: '0712345678' }), 'string');
  assert.equal(typeof validateCheckout({ items, method: 'paystack', contact: 'buyer@example.com' }), 'object');
});

test('category values match catalogue contract', () => {
  assert.equal(categories[0], 'All');
  const expected = ['Polo Shirts', 'Classic T-Shirts', "Ladies' Tops", 'Bodysuits', 'Bra Tops', 'Crochet Tops', 'Crochet Accessories', 'Hoodies & Sweatpants'];
  for (const name of expected) assert.ok(categories.includes(name), `missing category ${name}`);
  const allowed = new Set(categories.filter(c => c !== 'All'));
  for (const p of products) assert.ok(allowed.has(p.category), `bad category ${p.category} on ${p.id}`);
});

test('comingSoon shape and field invariants', () => {
  assert.equal(products.length, 18);
  for (const p of products) {
    assert.ok(p.id && typeof p.id === 'string', `bad id on ${p.id}`);
    assert.ok(p.name && typeof p.name === 'string', `bad name on ${p.id}`);
    assert.ok(p.description && typeof p.description === 'string', `bad description on ${p.id}`);
    assert.ok(Number.isInteger(p.price) && p.price >= 100 && p.price <= 500000, `bad price on ${p.id}`);
    if (p.comingSoon) {
      assert.equal(p.image, null, `comingSoon ${p.id} should have null image`);
    } else {
      assert.ok(typeof p.image === 'string' && p.image.startsWith('/products/'), `bad image on ${p.id}`);
    }
  }
  assert.equal(products.filter(p => p.comingSoon).length, 6);
});

test('comingSoon items never start checkout', () => {
  const soon = products.find(p => p.comingSoon);
  assert.ok(soon, 'need a comingSoon product');
  const normal = products.find(p => !p.comingSoon);
  assert.ok(normal, 'need a normal product');
  assert.equal(typeof validateCheckout({ items: [{ id: soon.id, quantity: 1 }], contact: '0712345678' }), 'string');
  assert.match(validateCheckout({ items: [{ id: soon.id, quantity: 1 }], contact: '0712345678' }), /not available yet/);
  const mixed = validateCheckout({ items: [{ id: normal.id, quantity: 1 }, { id: soon.id, quantity: 1 }], contact: '0712345678' });
  assert.equal(typeof mixed, 'string');
});

test('price sanity and quantity bounds', () => {
  const avail = products.filter(p => !p.comingSoon);
  const cheapest = avail.reduce((a, b) => (b.price < a.price ? b : a));
  const single = validateCheckout({ items: [{ id: cheapest.id, quantity: 1 }], method: 'mpesa', contact: '0712345678' });
  assert.equal(typeof single, 'object');
  assert.equal(single.total, cheapest.price);
  const a = avail[0];
  const b = avail[1] || avail[0];
  const multi = validateCheckout({ items: [{ id: a.id, quantity: 2 }, { id: b.id, quantity: 3 }], method: 'mpesa', contact: '0712345678' });
  assert.equal(typeof multi, 'object');
  assert.equal(multi.total, a.price * 2 + b.price * 3);
  assert.equal(typeof validateCheckout({ items: [{ id: a.id, quantity: 0 }], contact: '0712345678' }), 'string');
  assert.equal(typeof validateCheckout({ items: [{ id: a.id, quantity: 100 }], contact: '0712345678' }), 'string');
});

test('no dangling product images', () => {
  for (const p of products) {
    if (typeof p.image !== 'string') continue;
    const f = path.join(__dirname, '..', 'public', 'products', path.basename(p.image));
    assert.ok(fs.existsSync(f), `missing file for ${p.id}: ${f}`);
  }
});
