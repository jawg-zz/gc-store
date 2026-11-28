'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const gateway = require('./gateway');
const { findById } = require('./products');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); }
      catch (_) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function validateCheckout(body) {
  const items = body && Array.isArray(body.items) ? body.items : [];
  if (!items.length || items.length > 50) return 'Cart is empty or too large';
  const clean = [];
  let total = 0;
  for (const item of items) {
    const product = findById(item.id);
    const qty = Number(item.quantity);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 99) return 'Invalid cart item';
    // Support both the current `available` flag and the legacy `comingSoon`
    // flag so an older cached cart cannot slip an unavailable item through.
    if (product.available === false || product.comingSoon === true) {
      return 'Some items are not available yet';
    }
    clean.push({ id: product.id, name: product.name, price: product.price, quantity: qty });
    total += product.price * qty;
  }
  if (total < 100 || total > 500000) return 'Invalid order total';
  const method = body.method === 'mpesa' ? 'mpesa' : 'paystack';
  const contact = String(body.contact || '').trim();
  if (!contact || contact.length > 254) return 'Contact is required';
  if (method === 'mpesa') {
    const digits = contact.replace(/^\+/, '').replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 12) return 'Enter a valid M-Pesa phone number';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
    return 'Enter a valid email address';
  }
  return { items: clean, total, method, contact };
}

async function handleCheckout(req, res) {
  if (!gateway.configured()) {
    return json(res, 503, { error: 'Payment gateway is not configured' });
  }
  let order;
  try {
    order = validateCheckout(await readBody(req));
  } catch (e) {
    return json(res, 400, { error: e.message });
  }
  if (typeof order === 'string') return json(res, 400, { error: order });

  try {
    await gateway.ensureAddOn();
    const customer = await gateway.ensureCustomer(order.method, order.contact);
    const invoice = await gateway.createInvoice(
      customer.external_id,
      order.total,
      order.items,
    );
    const details = await gateway.requestPayment(invoice.lago_id);
    if (!details.payment_url) {
      throw new Error('Gateway did not return a payment URL');
    }
    return json(res, 200, {
      paymentUrl: details.payment_url,
      invoiceId: invoice.lago_id,
      amount: order.total,
      method: order.method,
    });
  } catch (e) {
    const g = e.gateway || {};
    const message = g.errorMessage || e.message || 'Checkout failed';
    console.error('checkout failed:', message, g.details || '');
    return json(res, 502, { error: message });
  }
}

async function handleStatus(req, res, url) {
  const id = url.searchParams.get('invoiceId');
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) return json(res, 400, { error: 'Invalid invoice id' });
  try {
    const invoice = await gateway.getInvoice(id);
    return json(res, 200, {
      paymentStatus: invoice.payment_status || 'pending',
      status: invoice.status || 'pending',
    });
  } catch (e) {
    return json(res, 502, { error: (e.gateway || {}).errorMessage || e.message });
  }
}

function serveStatic(res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const filePath = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA-style fallback for extensionless routes.
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(fallback, (e2, data) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(data);
      });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
    if (ext === '.jpg' || ext === '.png' || ext === '.jpeg') {
      headers['Cache-Control'] = 'public, max-age=86400';
    }
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return json(res, 200, { ok: true, gateway: gateway.configured(), service: 'gc-store' });
    }
    if (req.method === 'GET' && url.pathname === '/api/products') {
      return json(res, 200, { products: require('./products').products });
    }
    if (req.method === 'POST' && url.pathname === '/api/checkout') {
      return await handleCheckout(req, res);
    }
    if (req.method === 'GET' && url.pathname === '/api/order-status') {
      return await handleStatus(req, res, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return json(res, 405, { error: 'Method not allowed' });
    }
    return serveStatic(res, url.pathname);
  } catch (e) {
    console.error('request error:', e);
    if (!res.headersSent) return json(res, 500, { error: 'Internal server error' });
    res.end();
  }
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Georgina Collections store listening on :${PORT} (gateway: ${gateway.configured() ? 'configured' : 'not configured'})`);
  });
}

module.exports = { server, validateCheckout };
