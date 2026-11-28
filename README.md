# Georgina Collections store

Polished, minimal storefront for the Georgina Collections WhatsApp shop, backed by the
Lago payment gateway at `https://lago-pay.spidmax.win` (M-Pesa STK push + Paystack cards).

## Run locally

```sh
LAGO_URL=https://lago-pay.spidmax.win LAGO_API_KEY=<key> PORT=3000 npm start
```

No dependencies to install — uses Node built-ins only (Node 18+).

## Payment flow

Browser cart → `POST /api/checkout` → server:

1. `ensureCustomer` — idempotent Lago customer (M-Pesa by phone, Paystack by email)
2. `ensureAddOn` — shared `georgina-collections` add-on
3. `createInvoice` — one fee with `unit_amount_cents = KES * 100` (correct minor units)
4. `POST /api/v1/invoices/:id/payment_url` — Lago triggers STK push (M-Pesa) or returns
   a Paystack checkout URL
5. Browser is handed the URL and polls `/api/order-status?invoiceId=...` if needed

The API key never leaves the server. Prices are validated server-side against the
catalogue; the browser cannot set amounts.

## Config

- `LAGO_URL` (default `https://lago-pay.spidmax.win`)
- `LAGO_API_KEY` (required for payments)
- `LAGO_ADD_ON_CODE` (default `georgina-collections`)
- `PORT` (default 3000)

Images in `public/products/` are the shop's own photos from the Georgina Collections
WhatsApp group. Prices are placeholders — confirm with Paulah before launch.
