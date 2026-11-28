# Georgina Collections — store notes

## Live
- URL: https://georgina.spidmax.win
- GitHub: https://github.com/jawg-zz/gc-store
- Dokploy applicationId: G9zpvWLXPqGY5ahFdbt4g (project Spidmax / production)
- Images: the shop's own polo/tee photos, pulled from the Georgina Collections WhatsApp group.
- Prices are placeholders (polos KSh 1,800 / tees KSh 1,200) — confirm with Paulah before launch.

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
