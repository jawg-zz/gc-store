// Checkout payload validation. Sync: returns a cleaned order or an exact
// error string from the shared contract. Server-side totals always win —
// any client-supplied total/amount/price fields are ignored.
import { z } from 'zod';
import { findById } from './products.js';

export interface ValidatedItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export type CheckoutMethod = 'mpesa' | 'paystack';

export interface ValidatedCheckout {
  items: ValidatedItem[];
  total: number;
  method: CheckoutMethod;
  contact: string;
}

// Coarse shape check only; every precise rule below mirrors server.js so
// error strings stay byte-identical. Unknown extra fields are ignored.
const CheckoutShape = z
  .object({
    items: z.array(z.unknown()).min(1).max(50),
    method: z.unknown().optional(),
    contact: z.unknown().optional(),
  })
  .passthrough();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCheckout(body: unknown): ValidatedCheckout | string {
  const parsed = CheckoutShape.safeParse(body);
  if (!parsed.success) return 'Cart is empty or too large';
  const { items } = parsed.data;

  const clean: ValidatedItem[] = [];
  let total = 0;
  for (const raw of items) {
    const line = raw as { id?: unknown; quantity?: unknown };
    const product =
      typeof line?.id === 'string' ? findById(line.id) : null;
    const qty = Number(line?.quantity);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return 'Invalid cart item';
    }
    if (product.available === false || product.comingSoon === true) {
      return 'Some items are not available yet';
    }
    clean.push({ id: product.id, name: product.name, price: product.price, quantity: qty });
    total += product.price * qty;
  }
  if (total < 100 || total > 500000) return 'Invalid order total';

  const method: CheckoutMethod = parsed.data.method === 'mpesa' ? 'mpesa' : 'paystack';
  const contact = String(parsed.data.contact || '').trim();
  if (!contact || contact.length > 254) return 'Contact is required';
  if (method === 'mpesa') {
    const digits = contact.replace(/^\+/, '').replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 12) return 'Enter a valid M-Pesa phone number';
  } else if (!EMAIL_RE.test(contact)) {
    return 'Enter a valid email address';
  }
  return { items: clean, total, method, contact };
}
