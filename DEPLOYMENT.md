# Georgina Collections — store notes

## Live
- URL: https://georgina.spidmax.win
- GitHub: https://github.com/jawg-zz/gc-store
- Dokploy applicationId: G9zpvWLXPqGY5ahFdbt4g (project Spidmax / production)
- Images: 20 real shop photos from the Georgina Collections WhatsApp group (polos, tees, 10 ladies' tops with prices from the group, real bra top) + 5 licensed representative stock photos for Bodysuit, Crochet Tops ×2, Crochet Tote and Hoodie. Stock photos are credited in `public/product-attribution.json` and labelled `Representative photo` in the UI — replace with Paulah's own shots before launch.
- Prices are placeholders (polos KSh 1,800 / tees KSh 1,200; other categories from group chat estimates) — confirm with Paulah before launch.

## Catalogue conventions
- 26 items / 8 canonical categories; stable `GC-*` SKUs, `categoryId` + label, integer KES prices, optional size options, explicit `available` flag.
- All 18 are currently purchasable. Unavailable items (`available: false`, or legacy `comingSoon: true`) render a typographic tile + `Notify me` WhatsApp link and are refused by checkout client- and server-side.
- To add a real item: add its photo to `public/products/`, add a new `GC-*` SKU to `products.js` with its `categoryId`, and confirm the price with Paulah. To retire one, set `available: false` rather than deleting the SKU (keeps old carts/orders valid).

## Frontend
- Category filter pills + search box filter the grid.
- Cart persists until payment confirmed (order-status poll) or explicit `Clear bag`.
- Order-status polling: every 4s x 15; success shows payment-confirmed + order reference.
- Accessibility: focus states, aria labels, Escape closes cart/status overlays.

## Payments
- Gateway: Lago at https://lago-pay.spidmax.win (REST /api/v1 + /api/graphql).
- API key is stored only in the Dokploy app env and a 600 file on the gateway; never in the repo.
- Checkout: server creates customer -> shared add-on -> invoice -> POST /payment_url.
- Paystack card rail: VERIFIED end-to-end; returns real https://checkout.paystack.com/... URLs. Settlement webhook already registered on Lago.
- M-Pesa rail: reaches Safaricom but the Lago provider record still has placeholder credentials (same behaviour as confetti.spidmax.win). The invoice is marked failed and /payment_url returns https://developer.safaricom.co.ke.

## To activate real M-Pesa
1. Get the real Daraja consumer key, secret, passkey and shortcode (production shortcode 615395 is already known from earlier work).
2. In Lago GraphQL (https://lago-pay.spidmax.win/api/graphql), call addMpesaPaymentProvider / updateMpesaPaymentProvider with input fields: code, name, consumerKey, consumerSecret, passKey, shortCode. The update mutation accepts code/name only in this build, so use the ADD mutation (upsert) as documented in memory/2026-11-20.md to reset secrets.
3. Re-test with the owner phone: place a small order, choose M-Pesa, confirm the STK push prompt and that the invoice flips to paid.

## Test artifacts (unpaid)
- Paystack smoke invoice 05efe63f-3dc0-4cc5-8aa7-6b50c5f266bc -> checkout URL verified reachable.
- M-Pesa smoke invoice 30849de4-04e6-4877-95cd-8918429ac511 -> pending credentials, not charged.

## Compose migration (pending)

Dokploy currently builds as a Dockerfile application. To cut over, change the
Dokploy service from application `buildType: dockerfile` to compose `sourceType`
pointing at `docker-compose.yml` (single app service, port 3000, existing domain
route via Traefik — no Caddy/Nginx). Set env vars in the Dokploy UI
(`LAGO_URL`, `LAGO_API_KEY`, `LAGO_ADD_ON_CODE`, `PORT`, `REDIS_URL`,
`SQLITE_PATH` — names only, no values here). Named volumes `sqlite-data` /
`redis-data` persist. Do NOT perform the switch in this change; rollback =
redeploy `Dockerfile.legacy` as application.
