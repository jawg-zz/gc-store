# Georgina Collections store

Polished, minimal storefront for the Georgina Collections WhatsApp shop, backed by the
Lago payment gateway at `https://lago-pay.spidmax.win` (M-Pesa STK push + Paystack cards).

## Catalogue

18 items across 8 categories: Polo Shirts, Classic T-Shirts, Ladies' Tops, Bodysuits,
Bra Tops, Crochet Tops, Crochet Accessories, Hoodies & Sweatpants.

12 items have real photos from the Georgina Collections WhatsApp group. 6 are
`comingSoon` placeholders (Bodysuits, Bra Tops, Crochet Tops x2, Crochet Accessories,
Hoodies & Sweatpants): they render as typographic tiles with a `Coming soon` badge
and a `Notify me` link (WhatsApp to +254759899617) instead of an add-to-bag button.
Coming-soon items can never enter the cart or checkout — enforced client-side
(they are not addable) and server-side (`POST /api/checkout` rejects them).

## Browsing

Category filter pills plus a search box filter the grid by name/category.
Cart drawer is accessible (focus states, aria labels, Escape closes it).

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
5. Browser is handed the URL and polls `/api/order-status?invoiceId=...` (every 4s,
   up to 15 attempts) for the M-Pesa path

The cart is kept until payment is confirmed or the shopper clicks `Clear bag`
explicitly. On confirmation the success state shows `Payment confirmed` plus the
order reference. The API key never leaves the server. Prices are validated
server-side against the catalogue; the browser cannot set amounts.

## Config

- `LAGO_URL` (default `https://lago-pay.spidmax.win`)
- `LAGO_API_KEY` (required for payments)
- `LAGO_ADD_ON_CODE` (default `georgina-collections`)
- `PORT` (default 3000)

Images in `public/products/` are the shop's own photos from the Georgina Collections
WhatsApp group. Prices are placeholders — the 6 coming-soon items still need
Paulah's confirmation before launch.

## M-Pesa status

Real M-Pesa charges do NOT work yet: the Lago provider record still has placeholder
credentials (see DEPLOYMENT.md `To activate real M-Pesa`). Paystack cards are the
verified rail.
