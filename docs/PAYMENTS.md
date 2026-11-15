# Payments

Credits are bought in two places and land on the same account. 1 credit = 1 full analysis or 1 chat message; the product is
**10 credits**. Credits are only ever added by the backend, after the payment provider has confirmed the payment.

```
Web:     Account → Buy 10 credits → Stripe Checkout → webhook → POST /api/stripe/webhook      → +10 credits
iPhone:  Account → Buy 10 credits → Apple → RevenueCat → webhook → POST /api/revenuecat/webhook → +10 credits
```

| Piece | Where |
| --- | --- |
| Stripe: start a checkout, read the webhook | `backend/app/services/payments.py`, `backend/app/api/` (`/api/premium`, `/api/stripe/webhook`) |
| RevenueCat webhook | `backend/app/services/revenuecat.py` (`/api/revenuecat/webhook`) |
| Product id to credits | `APPLE_CREDIT_PRODUCTS` in `packages/swing-core/src/quota.ts` and `backend/app/swing_core/quota.py`: `credits_10` is 10 |
| iPhone app | `mobile/src/lib/iap.ts` and `mobile/src/components/BuyCredits.tsx` |
| Double crediting | Impossible: the provider's transaction id is stored as `purchases.provider_ref` (unique) |
| Refunds | Logged, credits are not taken back |
| Guests | A guest has no account to put credits on, so the apps ask them to create an account first |

## Stripe (web)

Set in the backend's Vercel environment, then redeploy:

| Variable | Value |
| --- | --- |
| `PAYMENTS_PROVIDER` | `stripe` (`mock` adds credits for free, for tests only) |
| `STRIPE_SECRET_KEY` | the secret key (`sk_test_...` while testing) |
| `STRIPE_PRICE_ID` | the price of the product "10 credits" |
| `STRIPE_WEBHOOK_SECRET` | the signing secret (`whsec_...`) of the webhook below |

Webhook (Stripe → Developers → Webhooks): URL `https://ai-swing-analyzer.vercel.app/api/stripe/webhook`, event
`checkout.session.completed`.

**Test:** log in on the website (not as a guest), Account → Buy 10 credits, pay with card `4242 4242 4242 4242`, any future
date and any CVC. The balance goes up by 10. `stripe trigger checkout.session.completed` does not work on this account
(Managed Payments); test through the website instead.

## Apple and RevenueCat (iPhone)

The app sells the consumable in-app purchase `credits_10`. RevenueCat talks to Apple and reports each purchase to the
backend; the app signs in to RevenueCat with our user id, so the purchase is credited to the right account.

1. **Apple** (App Store Connect → Business): the **Paid Apps Agreement** must be "Active", otherwise nothing can be bought, not even in
   TestFlight. Consider the App Store Small Business Program (15 % instead of 30 %).
2. **The product** (app → Monetization → In-App Purchases): type Consumable, product id exactly `credits_10`, price €0.99
   (Apple has no €1.00 price point), an English display name and description, and a review screenshot of the buy button.
   It is attached to the app version before it is submitted for review.
3. **In-App Purchase key** (Users and Access → Integrations → In-App Purchase): download the `.p8` file (only possible once)
   and note the Key ID and Issuer ID.
4. **RevenueCat**: add the app (bundle ID `ai.swinganalyzer.app`) with that key; add the product `credits_10` (no
   entitlements or offerings are needed); copy the public Apple SDK key (`appl_...`) into `mobile/eas.json`
   (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`; it is a public key). Without it the app shows no buy button.
5. **Webhook** (RevenueCat → Integrations → Webhooks): URL `https://ai-swing-analyzer.vercel.app/api/revenuecat/webhook`,
   Authorization header value = a long random string, environments production and sandbox. Put the same string in the backend's
   Vercel environment as `REVENUECAT_WEBHOOK_AUTH`, and redeploy. "Send test event" must answer 200; 401 means the two values differ.

**Test** (TestFlight build, not Expo Go): create a sandbox tester (App Store Connect → Users and Access → Sandbox), install the
build from TestFlight, Account → Buy 10 credits. Apple's sheet says "Sandbox", nothing is charged, and the balance goes up by 10 within
seconds. Sandbox purchases are credited and marked "(sandbox)" in the log.

## App Review

Attach `credits_10` to the version before sending it in; the first in-app purchase is reviewed together with the app. Credits
bought on the website also work in the app. That is allowed because the same credits can be bought in the app too; the app does not
link to or mention buying on the website.
