# Georgina Collections store

Polished, minimal storefront for the Georgina Collections WhatsApp shop, backed by the
Lago payment gateway at `https://lago-pay.spidmax.win` (M-Pesa STK push + Paystack cards).

## Catalogue

34 items across 8 canonical categories: Polo Shirts, Classic T-Shirts, Ladies' Tops,
Bodysuits, Bra Tops, Crochet Tops, Crochet Accessories, Hoodies & Sweatpants.

Catalogue follows ecommerce modelling conventions: stable `GC-*` SKUs that survive
renames, `categoryId` + display label, whole-KES integer prices, explicit `available`
status and optional size options. See `categoryDefs` in `src/products.ts`.

20 items have the shop's own photos from the WhatsApp group (including 10 new
ladies' tops and a real bra top found in the group media). 5 previously
photo-less items still use **licensed representative stock photos** (Bodysuit, Bra Top,
Crochet Halter Top, Crochet Cowl Top, Crochet Tote, Hoodie) so the whole catalogue is
shoppable; each is labelled `Representative photo` in the UI and credited in
`public/product-attribution.json`. These MUST be replaced with Paulah's own product
shots before launch. Items with `available: false` still render as typographic tiles
with a `Notify me` WhatsApp link (+254759899617) and are refused by checkout both
client- and server-side (the legacy `comingSoon` flag is also honoured for old carts).

## Browsing

Category filter pills plus a search box filter the grid by name/category.
Cart drawer is accessible (focus states, aria labels, Escape closes it).

## Run locally

```sh
npm install
npm run dev
```

Dev runs with `tsx watch` on `src/index.ts`. Production path:

```sh
docker compose up --build
```

The TypeScript source is the only entrypoint (`src/index.ts` → `dist/index.js` in the container).

Tests: `npm test` (13 tests). Build: `npm run build` (`tsc`).

## Architecture

- Hono API + `serveStatic` for `public/`
- Zod checkout validation
- `node:sqlite` orders repo (interface + in-memory fallback)
- Redis rate-limit (20/min) / idempotency with in-memory fallback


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

| Var | Notes |
| --- | --- |
| `LAGO_URL` | Default `https://lago-pay.spidmax.win` |
| `LAGO_API_KEY` | Required for payments |
| `LAGO_ADD_ON_CODE` | Default `georgina-collections` |
| `PORT` | Default `3000` |
| `REDIS_URL` | Optional; in-memory fallback when unset/unreachable |
| `SQLITE_PATH` | Default `./data/orders.db` (`/data/orders.db` in container) |
| `SQLITE_DISABLE=1` | Force in-memory store |

Images in `public/products/` are mostly the shop's own photos from the WhatsApp
group; six representative stock photos are credited in `public/product-attribution.json`
and must be swapped for Paulah's own shots. All prices are placeholders pending
Paulah's confirmation.

## M-Pesa status

Real M-Pesa charges do NOT work yet: the Lago provider record still has placeholder
credentials (see DEPLOYMENT.md `To activate real M-Pesa`). Paystack cards are the
verified rail.
