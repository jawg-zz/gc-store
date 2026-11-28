// Thin, server-side REST client for the Lago payment gateway.
// The browser never sees LAGO_API_KEY. Checkout is created on the server,
// and the returned Paystack/M-Pesa URL is handed to the customer's browser.
//
// Proven against the live gateway on 2026-11-28: customer -> add-on -> invoice
// -> POST /payment_url returns a real checkout.paystack.com URL.

import * as crypto from 'node:crypto';

const LAGO_URL: string = (process.env.LAGO_URL || 'https://lago-pay.spidmax.win').replace(/\/+$/, '');
const API_KEY: string = process.env.LAGO_API_KEY || '';
export const ADD_ON_CODE: string = process.env.LAGO_ADD_ON_CODE || 'georgina-collections';
const CURRENCY = 'KES';

export interface GatewayErrorInfo {
  status?: number;
  code?: string;
  errorMessage?: string;
  details?: unknown;
}

export interface InvoiceItem {
  quantity: number;
  name: string;
}

export type CustomerKind = 'mpesa' | 'card';

export function configured(): boolean {
  return Boolean(API_KEY);
}

async function api(path: string, options: RequestInit = {}): Promise<any> {
  let res: Response;
  try {
    res = await fetch(LAGO_URL + path, {
      ...options,
      headers: {
        Authorization: 'Bearer ' + API_KEY,
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch (e: any) {
    const err = new Error('gateway unreachable: ' + (e && e.message ? e.message : e)) as Error & { gateway: GatewayErrorInfo };
    err.gateway = { errorMessage: err.message };
    throw err;
  }
  let body: any = {};
  try { body = await res.json(); } catch (_) { body = {}; }
  if (!res.ok) {
    const err = new Error(
      body.error || (body.error_details as any)?.base?.[0] || body.message || ('gateway HTTP ' + res.status),
    ) as Error & { gateway: GatewayErrorInfo };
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

function isDuplicate(e: any): boolean {
  const g: GatewayErrorInfo = e.gateway || {};
  return g.status === 422 && JSON.stringify(g.details || {}).includes('value_already_exist');
}

// Customer ids are deterministic so repeat buyers reuse the same Lago record.
export async function ensureCustomer(kind: CustomerKind, identifier: string, name?: string): Promise<any> {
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
  const payload: Record<string, unknown> = {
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

export async function ensureAddOn(): Promise<any> {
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
  } catch (e: any) {
    if ((e.gateway || {}).status !== 422) throw e;
    return { code: ADD_ON_CODE };
  }
}

export async function createInvoice(externalId: string, amountKes: number, items: InvoiceItem[]): Promise<any> {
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

export async function requestPayment(invoiceId: string): Promise<any> {
  const r = await api('/api/v1/invoices/' + encodeURIComponent(invoiceId) + '/payment_url', {
    method: 'POST',
    body: '{}',
  });
  return r.invoice_payment_details || {};
}

export async function getInvoice(invoiceId: string): Promise<any> {
  const r = await api('/api/v1/invoices/' + encodeURIComponent(invoiceId));
  return r.invoice;
}
