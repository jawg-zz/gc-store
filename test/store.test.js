'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCheckout } = require('../server');
const { products, findById } = require('../products');

test('catalogue has unique ids and positive prices', () => {
  const ids = products.map(p => p.id);
  assert.equal(new Set(ids).size, products.length);
  for (const p of products) assert.ok(p.price > 0 && p.image.startsWith('/products/'));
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
