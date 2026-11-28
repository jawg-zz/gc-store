# Georgina Collections — store notes

## Live
- URL: https://georgina.spidmax.win
- GitHub: https://github.com/jawg-zz/gc-store
- Dokploy applicationId: G9zpvWLXPqGY5ahFdbt4g (project Spidmax / production)
- Images: the shop's own photos, pulled from the Georgina Collections WhatsApp group — polos, tees, and ladies-tops now have photos; categories 4–8 (Bodysuits, Bra Tops, Crochet Tops, Crochet Accessories, Hoodies & Sweatpants) are photo-less by design for now (coming-soon tiles).
- Prices are placeholders (polos KSh 1,800 / tees KSh 1,200) — confirm with Paulah before launch.

## Catalogue & coming-soon
- 18 items / 8 categories; 12 with photos, 6 `comingSoon` (typographic tiles + `Notify me` WhatsApp link, never enter cart/checkout — client + server enforced).
- For Paulah to launch a coming-soon item: add its photo to `public/products/`, set its `image` and `comingSoon: false` in `products.js`, and confirm its price.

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
