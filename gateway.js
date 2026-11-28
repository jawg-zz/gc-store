'use strict';

// Thin, server-side REST client for the Lago payment gateway.
// The browser never sees LAGO_API_KEY. Checkout is created on the server,
// and the returned Paystack/M-Pesa URL is handed to the customer's browser.
//
// Proven against the live gateway on 2026-11-28: customer -> add-on -> invoice
// -> POST /payment_url returns a real checkout.paystack.com URL.

const crypto = require('crypto');
const LAGO_URL = (process.env.LAGO_URL || 'https://lago-pay.spidmax.win').replace(/\/+$/, '');
const API_KEY = process.env.LAGO_API_KEY || '';
const ADD_ON_CODE = process.env.LAGO_ADD_ON_CODE || 'georgina-collections';
const CURRENCY = 'KES';

function configured() {
  return Boolean(API_KEY);
}

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(LAGO_URL + path, {
      ...options,
      headers: {
        Authorization: 'Bearer ' + API_KEY,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    const err = new Error('gateway unreachable: ' + (e && e.message ? e.message : e));
    err.gateway = { errorMessage: err.message };
    throw err;
  }
  let body = {};
  try { body = await res.json(); } catch (_) { body = {}; }
  if (!res.ok) {
    const err = new Error(body.error || body.error_details?.base?.[0] || body.message || ('gateway HTTP ' + res.status));
    err.gateway = {
      status: res.status,
      code: body.code,
      errorMessage: err.message,
      details: body.error_details,
    };
    throw err;
  }
  return body;
}

function isDuplicate(e) {
  const g = e.gateway || {};
  return g.status === 422 && JSON.stringify(g.details || {}).includes('value_already_exist');
}

// Customer ids are deterministic so repeat buyers reuse the same Lago record.
async function ensureCustomer(kind, identifier, name) {
  const prefix = kind === 'mpesa' ? 'gc-mpesa-' : 'gc-card-';
  const key = kind === 'mpesa'
    ? String(identifier).replace(/^\+/, '').replace(/\D/g, '')
    : crypto.createHash('sha256').update(String(identifier).trim().toLowerCase()).digest('hex').slice(0, 16);
  const externalId = prefix + key;
  const billingConfiguration = kind === 'mpesa'
    ? {
        payment_provider: 'mpesa',
        payment_provider_code: 'mpesa',
        provider_customer_id: key,
        sync_with_provider: true,
      }
    : {
        payment_provider: 'paystack',
        payment_provider_code: 'paystack',
        provider_customer_id: externalId,
        sync_with_provider: true,
      };
  const payload = {
    external_id: externalId,
    name: name || (kind === 'mpesa' ? 'M-Pesa ' + key : 'Card ' + externalId),
    currency: CURRENCY,
    billing_configuration: billingConfiguration,
  };
  if (kind === 'mpesa') payload.phone = key;
  else payload.email = identifier;

  try {
    const r = await api('/api/v1/customers', {
      method: 'POST',
      body: JSON.stringify({ customer: payload }),
    });
    return r.customer;
  } catch (e) {
    if (!isDuplicate(e)) throw e;
    const r = await api('/api/v1/customers/' + encodeURIComponent(externalId));
    return r.customer;
  }
}

async function ensureAddOn() {
  try {
    const r = await api('/api/v1/add_ons', {
      method: 'POST',
      body: JSON.stringify({
        add_on: {
          name: 'Georgina Collections',
          code: ADD_ON_CODE,
          amount_cents: 100,
          amount_currency: CURRENCY,
        },
      }),
    });
    return r.add_on;
  } catch (e) {
    if ((e.gateway || {}).status !== 422) throw e;
    return { code: ADD_ON_CODE };
  }
}

async function createInvoice(externalId, amountKes, items) {
  // Guard: Lago fee amounts use minor units. KES has 2 decimals.
  if (!Number.isInteger(amountKes) || amountKes <= 0) {
    throw new Error('Invalid amount');
  }
  const description = (items || []).map((i) => i.quantity + ' x ' + i.name).join(', ');
  const r = await api('/api/v1/invoices', {
    method: 'POST',
    body: JSON.stringify({
      invoice: {
        external_customer_id: externalId,
        currency: CURRENCY,
        fees: [{
          add_on_code: ADD_ON_CODE,
          quantity: 1,
          unit_amount_cents: amountKes * 100,
          description: description || 'Georgina Collections order',
        }],
      },
    }),
  });
  return r.invoice;
}

async function requestPayment(invoiceId) {
  const r = await api('/api/v1/invoices/' + encodeURIComponent(invoiceId) + '/payment_url', {
    method: 'POST',
    body: '{}',
  });
  return r.invoice_payment_details || {};
}

async function getInvoice(invoiceId) {
  const r = await api('/api/v1/invoices/' + encodeURIComponent(invoiceId));
  return r.invoice;
}

module.exports = {
  configured,
  ensureCustomer,
  ensureAddOn,
  createInvoice,
  requestPayment,
  getInvoice,
  ADD_ON_CODE,
};
