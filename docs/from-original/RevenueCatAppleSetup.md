# RevenueCat and Apple in-app purchase: setup

How the iPhone app sells credits with Apple's in-app purchase, through RevenueCat. Part 1 is what was done
(13 November 2026), step by step, so it can be repeated or checked. Part 2 explains how the pieces work together.

No secrets are in this file. The `.p8` key, the webhook value and passwords live outside git (see "Where things are").

---

## 1. Instructions

### 1.1 App Store Connect (appstoreconnect.apple.com)

1. **Paid Apps Agreement.** Business → Agreements: accept the *Paid Applications* agreement and fill in bank and tax
   details. Until it says **Active**, nothing can be bought, not even in TestFlight.
2. **In-App Purchase key** (for RevenueCat). Users and Access → Integrations → **In-App Purchase** → Generate key.
   - Download the `.p8` file (`SubscriptionKey_<KEY ID>.p8`). Apple lets you download it **only once**: keep a copy
     in a password manager, never in the project folder or git.
   - Note the **Key ID** and the **Issuer ID** shown on the same page.
3. **The product.** Apps → SwingAnalyzer → Monetization → In-App Purchases → **+**:
   - Type **Consumable**, Reference Name `10 credits`, Product ID **`credits_10`** (must match the code exactly).
   - **Availability:** all countries.
   - **Price Schedule:** base country Denmark (DKK), price **7,00 kr.** (= €0.99; Apple has no €1.00 price point).
   - **Display Name and Description** (English): `10 credits` / `10 credits: 10 swing analyses or chat messages.`
   - **Image** (optional): the app logo.
   - **Tax Category:** Match to parent app.
   - **Review Information:** a screenshot from the app (Account tab) and the note
     `Consumable: adds 10 credits to the user's account. 1 credit = 1 swing analysis or 1 chat message. Buy it on the Account tab.`
   - **Save.** Status becomes *Ready to Submit*. Do **not** press "Add for Review": the first in-app purchase is
     submitted together with a new app version (attached on the version page).
4. **Server notifications** (optional, recommended). App Information → **App Store Server Notifications**: paste
   RevenueCat's *Apple Server Notification URL* (from 1.2 step 2) as both Production and Sandbox URL, Version 2.
   This lets Apple tell RevenueCat about refunds quickly.
5. **Small Business Program** (optional): developer.apple.com/app-store/small-business-program. Apple then takes
   15 % instead of 30 %.

### 1.2 RevenueCat (app.revenuecat.com)

1. **Account and project.** Create a free account (confirm the email), and a project ("SwingAnalyser").
2. **The app.** Apps → **New App Store app**:
   - App name: `SwingAnalyser (App Store)`. Bundle ID: **`ai.swinganalyzer.app`**. Custom URL scheme: empty.
   - **In-app purchase key configuration:** upload the `.p8` file, enter the Key ID and Issuer ID. It should show
     **Valid credentials**.
   - *App Store Connect API* (a different `AuthKey_….p8`): skipped; only needed to import products automatically.
   - *Apple Server Notification URL*: copied into App Store Connect (1.1 step 4).
     *Forwarding URL*: empty. *Track new purchases from server-to-server notifications*: off.
   - Save.
3. **The product.** Product catalog → **Products** → in the *SwingAnalyser (App Store)* box → **New product**:
   Identifier **`credits_10`**, display name `10 Credits`, type **Consumable** → Create Product.
   Entitlements, Offerings and Paywalls are **not** used (the app asks for `credits_10` directly).
4. **The public SDK key.** API keys → *SDK API keys* → the **SwingAnalyser (App Store)** row (not *Test Store*):
   the key starting with `appl_`. It is public (built into the app) and is set in
   [`mobile/eas.json`](../mobile/eas.json) as `EXPO_PUBLIC_REVENUECAT_IOS_KEY`. Secret keys (`sk_…`) are not used.
5. **The webhook.** Integrations → Webhooks → **Add**:
   - Name `SwingAnalyzer backend`, status Active.
   - URL **`https://swing-analyzer-ai.vercel.app/api/revenuecat/webhook`**.
   - Authorization header value: a random 48-character value. It was generated into `.env.vercel` as
     `REVENUECAT_WEBHOOK_AUTH` (make a new one with `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`).
   - Environment: Both Production and Sandbox. App: All apps. Event type: All events.

### 1.3 Vercel

Settings → Environment Variables → **`REVENUECAT_WEBHOOK_AUTH`** = exactly the same value as the webhook's
Authorization header. Then deploy (a `git push` deploys).

Check from a terminal: a POST to the webhook without the value answers **401** (route live, variable set; **503**
means the variable is missing). RevenueCat → the webhook → **Send test event** answers 200, and `npm run logs` shows
`revenuecat.ignored: event TEST` (test events grant nothing).

### 1.4 Code (already in the repo)

| Piece | File |
| --- | --- |
| Product id → credits (`credits_10` → 10) | [`lib/quota.ts`](../lib/quota.ts) `APPLE_CREDIT_PRODUCTS` |
| Webhook route | [`app/api/revenuecat/webhook/route.ts`](../app/api/revenuecat/webhook/route.ts) |
| Webhook logic | [`lib/services/revenuecat-webhook.ts`](../lib/services/revenuecat-webhook.ts) |
| Tests | [`tests/revenuecat.test.ts`](../tests/revenuecat.test.ts) |
| App: RevenueCat SDK | [`mobile/src/lib/iap.ts`](../mobile/src/lib/iap.ts) (`react-native-purchases`) |
| App: buy button | [`mobile/src/components/BuyCredits.tsx`](../mobile/src/components/BuyCredits.tsx) (Account tab) |
| App: log in to RevenueCat | [`mobile/src/lib/auth.tsx`](../mobile/src/lib/auth.tsx) |

### 1.5 Test a purchase (still to do)

1. App Store Connect → Users and Access → **Sandbox** → Testers → **+**: an email that is not an Apple ID yet.
2. New build, in `mobile/`: `npx.cmd eas-cli@latest build -p ios --profile production --auto-submit`.
   Purchases need a real build: Expo Go hides the buy button.
3. In TestFlight: Account tab → **Buy 10 credits – 7,00 kr.** Apple's sheet says *[Sandbox]*; sign in with the
   sandbox tester. No money is charged.
4. The credits appear within seconds; `npm run logs` shows `revenuecat.granted: 10 credits (sandbox)`.

### 1.6 When submitting the app for review

On the app version page → *In-App Purchases and Subscriptions* → add `credits_10`, replace its review screenshot
with one showing the buy button, then submit app and purchase together. See [app-store-connect.md](app-store-connect.md).

---

## 2. Explanation

### Who does what

```
 iPhone app                     Apple                   RevenueCat                 Our backend (Vercel)
 ──────────                     ─────                   ──────────                 ────────────────────
 logs in to RevenueCat
 with our user id ─────────────────────────────────────▶ knows "customer = <id>"
 asks for "credits_10" ────────────────────────────────▶ asks Apple for the
                                                          price ◀────── 7,00 kr.
 shows "Buy 10 credits – 7,00 kr."
 user taps → Apple's sheet ──▶ takes the payment
                               signed receipt ────────▶ verifies it with Apple
                                                          (with the .p8 key)
                                                          NON_RENEWING_PURCHASE ──▶ checks Authorization
                                                                                    grants 10 credits once
 polls /api/account until
 the credits went up ◀──────────────────────────────────────────────────────────── credits: +10
```

- **Apple** owns the payment: price, the payment sheet, the money, refunds. The app never sees card details.
- **RevenueCat** sits between the app and Apple. It checks with Apple that each purchase is real (that is what the
  `.p8` In-App Purchase key is for) and then tells our backend through the webhook. Without RevenueCat we would have
  to verify Apple's signed transactions ourselves.
- **Our backend** decides what a purchase is worth and keeps the balance. Credits are only ever added on the
  server, never by the app, so a modified app cannot give itself credits.

### Why the app logs in to RevenueCat with our user id

RevenueCat would otherwise invent an anonymous id per phone. With our own account id (`Purchases.configure` /
`logIn` in `iap.ts`, called whenever the logged-in user changes), the webhook's `app_user_id` *is* our user id, so
the backend knows exactly whose account to credit. Logging out of the app also logs out of RevenueCat.

### The webhook and its safety checks

`POST /api/revenuecat/webhook`:

1. **Authorization:** the request's `Authorization` header must equal `REVENUECAT_WEBHOOK_AUTH` (compared in constant
   time). Anyone else gets 401. That value is the shared secret between RevenueCat and us; it must be identical in
   RevenueCat and in Vercel.
2. **Only purchases of known products count:** event type `NON_RENEWING_PURCHASE` (RevenueCat's name for a
   consumable) and a product in `APPLE_CREDIT_PRODUCTS`. Everything else (test events, other types, unknown
   products, anonymous ids, deleted accounts) is answered with 200 and ignored, so RevenueCat does not retry.
3. **Never twice:** Apple's transaction id is stored as the purchase's `provider_ref` (`apple:<transaction id>`),
   which is unique in the database. If RevenueCat delivers the same event again, no extra credits are given.
4. **Refunds** (`CANCELLATION`) are logged as `revenuecat.refund` but credits are not taken back, because they may
   already be spent.
5. **Sandbox** purchases (TestFlight) are credited too, and marked "(sandbox)" in the log.

Every outcome is written to the diagnostic log (`npm run logs`).

### Why the app waits after paying

Apple confirms the payment to the phone first; the webhook reaches our server a moment later. So after a
successful purchase the buy card polls `/api/account` every 2 seconds for up to 40 seconds until the balance has
gone up, then shows "10 credits added".

### Website and app, one balance

Credits bought on the website (Stripe, €1) and in the app (Apple, 7,00 kr.) go to the same account and the same
`users.credits` balance; the `purchases` table records each one with `provider` = `stripe` or `apple`. Apple allows
credits bought elsewhere to be used in the app because the same credits can also be bought in the app
(guideline 3.1.3(b)). The app itself never mentions or links to buying on the website.

### Where things are

| What | Where |
| --- | --- |
| `.p8` In-App Purchase key | Your password manager (and uploaded to RevenueCat). Not in the project. |
| Key ID, Issuer ID | App Store Connect → Users and Access → Integrations → In-App Purchase |
| Public SDK key (`appl_…`) | RevenueCat → API keys; in `mobile/eas.json` |
| Webhook secret | `.env.vercel` (gitignored), Vercel env `REVENUECAT_WEBHOOK_AUTH`, RevenueCat webhook settings |
| Product `credits_10` | App Store Connect (price, texts) and RevenueCat → Products |
| Purchases | Database table `purchases`; RevenueCat → Customers |
| Webhook log | `npm run logs` (events `revenuecat.*`) |

### Changing things later

- **Another pack** (e.g. 30 credits): create the consumable in App Store Connect and RevenueCat, add it to
  `APPLE_CREDIT_PRODUCTS`, and show it in `BuyCredits.tsx`.
- **New webhook secret:** generate one, update it in RevenueCat and in Vercel at the same time, redeploy.
- **Lost `.p8` key:** revoke it in App Store Connect, generate a new one and upload it in RevenueCat.
