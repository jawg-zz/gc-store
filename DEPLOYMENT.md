# Georgina Collections — store notes

## Live
- URL: https://georgina.spidmax.win
- GitHub: https://github.com/jawg-zz/gc-store
- Dokploy applicationId: G9zpvWLXPqGY5ahFdbt4g (project Spidmax / production)
- Images: 20 real shop photos from the Georgina Collections WhatsApp group (polos, tees, 10 ladies' tops with prices from the group, real bra top) + 5 licensed representative stock photos for Bodysuit, Crochet Tops ×2, Crochet Tote and Hoodie. Stock photos are credited in `public/product-attribution.json` and labelled `Representative photo` in the UI — replace with Paulah's own shots before launch.
- Prices are placeholders (polos KSh 1,800 / tees KSh 1,200; other categories from group chat estimates) — confirm with Paulah before launch.

## Catalogue conventions
- 34 items / 8 canonical categories; stable `GC-*` SKUs, `categoryId` + label, integer KES prices, optional size options, explicit `available` flag.
- Currently 34 items: 26 purchasable, 8 unavailable ("coming soon"). Unavailable items (`available: false`, or legacy `comingSoon: true`) render a typographic tile + `Notify me` WhatsApp link and are refused by checkout client- and server-side.
- To add a real item: add its photo to `public/products/`, add a new `GC-*` SKU to `src/products.ts` with its `categoryId`, and confirm the price with Paulah. To retire one, set `available: false` rather than deleting the SKU (keeps old carts/orders valid).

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

## Deployment outcome (2026-11-28, final)
- Live: https://georgina.spidmax.win — deployed as a **single Dokploy Compose service** `georgina-store-stack` (composeId Tdyivwxnif3NyfSxd-AdQ, appName georgina-store-stack-6mfsqh) in Spidmax/production.
- Both services live in that one stack: `app` (TypeScript/Hono) and `redis` (redis:7-alpine with --requirepass from `REDIS_PASSWORD`). Traefik routes only via Dokploy labels on dokploy-network — no host `ports:` mapping (it collides with other services on this host).
- Network: explicit `10.1.0.0/24` stack subnet (avoids exhausted Docker predefined pools) + external `dokploy-network` for Traefik.
- Volumes: `sqlite-data` (/data, orders.db) and `redis-data` persist under the stack.
- Env keys (values in Dokploy only): LAGO_URL, LAGO_API_KEY, LAGO_ADD_ON_CODE, PORT, NODE_ENV, SQLITE_PATH, REDIS_PASSWORD. REDIS_URL is composed inside the stack from REDIS_PASSWORD.
- Obsolete standalone application and managed Redis service were deleted; the domain route was moved to the stack.
- Verified live: /api/health reports `rateLimiter: "redis"`, 34 products, static assets 200, checkout generates a real Paystack URL ignoring forged prices, idempotency replay returns `X-Idempotency-Replayed: true`.
- M-Pesa still has placeholder Daraja credentials in Lago. No real charges in tests.
