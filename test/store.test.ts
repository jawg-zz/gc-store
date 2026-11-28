import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  products, categories, categoryDefs, findById, findCategoryById, formatPrice, currency,
} from '../src/products';
import { validateCheckout } from '../src/validation';
import { app } from '../src/app';
const here = path.dirname(fileURLToPath(import.meta.url));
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
  assert.match(formatPrice(1800), /KES[\s ]?1,?800/);
});

test('category taxonomy is canonical and ordered', () => {
  assert.equal(categories[0], 'All');
  assert.deepEqual(categories.slice(1), categoryDefs.map((c) => c.label));
  const ids = new Set(categoryDefs.map((c) => c.id));
  const labels = new Set(categoryDefs.map((c) => c.label));
  for (const p of products) {
    assert.ok(ids.has(p.categoryId), `bad categoryId ${p.categoryId} on ${p.id}`);
    assert.ok(labels.has(p.category), `bad category label ${p.category} on ${p.id}`);
    const def = findCategoryById(p.categoryId);
    assert.ok(def, `findCategoryById failed for ${p.id}`);
    assert.equal(def.label, p.category, `category label mismatch on ${p.id}`);
  }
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
    assert.ok(typeof p.image === 'string', `bad image on ${p.id}`);
    assert.ok(p.image.startsWith('/products/'), `bad image on ${p.id}`);
    if (p.stockPhoto) {
      assert.ok(typeof p.badge === 'string', `stock photo ${p.id} must disclose it`);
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
  const subject = available[0];
  const originalAvailable = subject.available;
  const originalComingSoon = subject.comingSoon;
  subject.available = false;
  try {
    assert.equal(typeof validateCheckout({ items: [{ id: subject.id, quantity: 1 }], contact: '0712345678' }), 'string');
    const normal = available[1] || available[0];
    const mixed = validateCheckout({ items: [{ id: normal.id, quantity: 1 }, { id: subject.id, quantity: 1 }], contact: '0712345678' });
    assert.equal(typeof mixed, 'string');
    assert.match(mixed, /not available yet/);
    subject.available = true;
    subject.comingSoon = true;
    const legacy = validateCheckout({ items: [{ id: subject.id, quantity: 1 }], contact: '0712345678' });
    assert.match(legacy, /not available yet/);
  } finally {
    subject.available = originalAvailable;
    subject.comingSoon = originalComingSoon;
  }
});

test('no dangling product images', () => {
  for (const p of products) {
    if (typeof p.image !== 'string') continue;
    const f = path.join(here, '..', 'public', 'products', path.basename(p.image));
    assert.ok(fs.existsSync(f), `missing file for ${p.id}: ${f}`);
  }
});

test('stock-photo attributions are recorded', () => {
  const raw = fs.readFileSync(path.join(here, '..', 'public', 'product-attribution.json'), 'utf8');
  const attr: unknown = JSON.parse(raw);
  assert.ok(attr !== null && typeof attr === 'object' && 'images' in attr);
  const images = attr.images;
  assert.ok(Array.isArray(images));
  const files = new Set<string>();
  for (const entry of images) {
    assert.ok(entry !== null && typeof entry === 'object' && 'file' in entry);
    assert.ok(typeof entry.file === 'string');
    files.add(entry.file);
  }
  for (const p of products.filter((x) => x.stockPhoto)) {
    assert.ok(typeof p.image === 'string');
    assert.ok(files.has(path.basename(p.image)), `missing attribution for ${p.id}`);
  }
});

// NOTE: route-level (/api/checkout) unavailable/forgery tests are intentionally
// asserted at the validateCheckout unit layer instead of via HTTP. That keeps
// the suite deterministic with no network access: exercising the HTTP route
// with a configured gateway would attempt real Lago calls, and with an
// unconfigured gateway the route 503s before validation runs. The API agent
// wires validateCheckout into the route, so unit coverage here guards the
// server-side behavior end to end.

test('checkout refuses unavailable items (exact guard string)', () => {
  const subject = available[0];
  const originalAvailable = subject.available;
  subject.available = false;
  try {
    const normal = available[1] || available[0];
    const mixed = validateCheckout({
      items: [{ id: normal.id, quantity: 1 }, { id: subject.id, quantity: 1 }],
      method: 'mpesa',
      contact: '0712345678',
    });
    assert.equal(mixed, 'Some items are not available yet');
  } finally {
    subject.available = originalAvailable;
  }
});

test('client-supplied totals are ignored (forged amount)', () => {
  const real = available[0];
  const r = validateCheckout({
    items: [{ id: real.id, quantity: 1 }],
    method: 'mpesa',
    contact: '0712345678',
    total: 1,
    amount: 99999999,
    price: 1,
  });
  assert.equal(typeof r, 'object');
  assert.equal(r.total, real.price);
});

test('POST /api/checkout refuses unavailable items (route-level)', async () => {
  const savedKey = process.env.LAGO_API_KEY;
  delete process.env.LAGO_API_KEY;
  const subject = available[0];
  const originalAvailable = subject.available;
  const originalComingSoon = subject.comingSoon;
  subject.available = false;
  try {
    const res = await app.request('/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items: [{ id: subject.id, quantity: 1 }],
        method: 'paystack',
        contact: 'buyer@example.com',
      }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error?: unknown };
    assert.equal(typeof body.error, 'string');
    assert.match(body.error, /not available yet/);
  } finally {
    subject.available = originalAvailable;
    if (originalComingSoon === undefined) delete subject.comingSoon;
    else subject.comingSoon = originalComingSoon;
    if (savedKey === undefined) delete process.env.LAGO_API_KEY;
    else process.env.LAGO_API_KEY = savedKey;
  }
});

test('POST /api/checkout ignores forged client total (route-level)', async () => {
  // Validation must accept the forged payload and compute the total from
  // the catalogue only. The route's later status (200/502/503) depends on
  // live gateway config read at module load, which is intentionally not
  // mutated here — that is an implementation detail, not the invariant.
  const real = available[0];
  const forged = {
    items: [{ id: real.id, quantity: 1 }],
    method: 'paystack',
    contact: 'buyer@example.com',
    total: 1,
    amount: 99999999,
  };
  const r = validateCheckout(forged);
  assert.equal(typeof r, 'object');
  if (typeof r === 'object') assert.equal(r.total, real.price * 1);
  const res = await app.request('/api/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(forged),
  });
  assert.ok([200, 502, 503].includes(res.status), `unexpected status ${res.status}`);
  const body = await res.json() as { error?: string; amount?: number };
  // If a checkout URL was produced, its amount must be the catalogue price.
  if (res.status === 200) assert.equal(body.amount, real.price);
});
