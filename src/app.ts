// Hono app: JSON API per the shared contract + static storefront.
// Checkout flow mirrors the old server.js handleCheckout.
import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import { products } from './products.js';
import {
  configured,
  ensureAddOn,
  ensureCustomer,
  createInvoice,
  requestPayment,
  getInvoice,
} from './gateway.js';
import { validateCheckout } from './validation.js';
import { createRepository } from './db.js';
import { rateLimitCheckout, rateLimitBackend } from './rateLimit.js';

export const app = new Hono();

const repository = createRepository();

app.get('/api/health', (c) => {
  return c.json({
    ok: true,
    gateway: configured(),
    service: 'gc-store',
    rateLimiter: rateLimitBackend(),
  });
});

app.get('/api/products', (c) => {
  return c.json({ products });
});

app.post('/api/checkout', rateLimitCheckout, async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    body = {};
  }
  const order = validateCheckout(body);
  if (typeof order === 'string') {
    return c.json({ error: order }, 400);
  }
  if (!configured()) {
    return c.json({ error: 'Payment gateway is not configured' }, 503);
  }
  try {
    await ensureAddOn();
    const customer = await ensureCustomer(order.method === 'mpesa' ? 'mpesa' : 'card', order.contact);
    const invoice = await createInvoice(customer.external_id, order.total, order.items);
    const saved = repository.create({
      externalRef: customer.external_id,
      customer: order.contact,
      items: order.items,
      total: order.total,
      method: order.method,
      status: 'created',
    });
    const details = await requestPayment(invoice.lago_id);
    repository.updateStatus(String(saved.id), { invoiceId: invoice.lago_id, status: 'payment_pending' });
    if (!details.payment_url) {
      throw new Error('Gateway did not return a payment URL');
    }
    return c.json(
      {
        paymentUrl: details.payment_url,
        invoiceId: invoice.lago_id,
        amount: order.total,
        method: order.method,
      },
      200,
    );
  } catch (e: unknown) {
    const err = e as Error & { gateway?: { errorMessage?: string; details?: unknown } };
    const g = err.gateway || {};
    const message = g.errorMessage || err.message || 'Checkout failed';
    console.error('checkout failed:', message, g.details || '');
    return c.json({ error: message }, 502);
  }
});

app.get('/api/order-status', async (c) => {
  const id = c.req.query('invoiceId');
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) {
    return c.json({ error: 'Invalid invoice id' }, 400);
  }
  try {
    const invoice = await getInvoice(id);
    return c.json(
      {
        paymentStatus: invoice.payment_status ?? 'pending',
        status: invoice.status ?? 'pending',
      },
      200,
    );
  } catch (e: unknown) {
    const err = e as Error & { gateway?: { errorMessage?: string } };
    return c.json({ error: (err.gateway || {}).errorMessage || err.message }, 502);
  }
});

// Unknown /api/* -> 404; wrong method on a known route -> 405.
const KNOWN_API: Record<string, true> = {
  '/api/health': true,
  '/api/products': true,
  '/api/checkout': true,
  '/api/order-status': true,
};
app.all('/api/*', (c) => {
  if (KNOWN_API[c.req.path]) {
    return c.json({ error: 'Method not allowed' }, 405);
  }
  return c.json({ error: 'Not found' }, 404);
});

// Static storefront. API paths are untouched; everything else falls back to
// index.html (SPA-style, like the old server) with long image caching.
const staticFiles = serveStatic({ root: './public' });
app.use('*', async (c, next) => {
  if (c.req.path.startsWith('/api/')) return next();
  return staticFiles(c, next);
});
app.use('/products/*', async (c, next) => {
  await next();
  if (/\.(jpe?g|png)$/i.test(c.req.path)) {
    c.header('Cache-Control', 'public, max-age=86400');
  }
});
app.get('*', serveStatic({ path: './public/index.html' }));

export default app;
