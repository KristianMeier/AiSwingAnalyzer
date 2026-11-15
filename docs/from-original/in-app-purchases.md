# In-app purchases (Apple, via RevenueCat)

The full walkthrough of the setup as it was done, with an explanation of how it works: [RevenueCatAppleSetup.md](RevenueCatAppleSetup.md).

The iPhone app sells credits with Apple's in-app purchase. RevenueCat talks to Apple, and tells our backend about
each purchase with a webhook; the backend then adds the credits. It works like Stripe on the website, and both add
credits to the same account.

```
iPhone app ──purchase──▶ Apple ──▶ RevenueCat ──webhook──▶ POST /api/revenuecat/webhook ──▶ +10 credits
   (logged in to RevenueCat with our user id)                (checks the Authorization header)
```

| Piece | Where |
| --- | --- |
| Product id → credits | `APPLE_CREDIT_PRODUCTS` in [`lib/quota.ts`](../lib/quota.ts): `credits_10` → 10 |
| Webhook | [`app/api/revenuecat/webhook/route.ts`](../app/api/revenuecat/webhook/route.ts), logic in [`lib/services/revenuecat-webhook.ts`](../lib/services/revenuecat-webhook.ts), tests in [`tests/revenuecat.test.ts`](../tests/revenuecat.test.ts) |
| App | [`mobile/src/lib/iap.ts`](../mobile/src/lib/iap.ts) and the "Buy 10 credits" card [`mobile/src/components/BuyCredits.tsx`](../mobile/src/components/BuyCredits.tsx) on the Account tab |
| Double crediting | Impossible: Apple's transaction id is stored as `purchases.provider_ref` (`apple:<id>`), which is unique |
| Refunds | Logged (`revenuecat.refund` in `npm run logs`), credits are not taken back |
| Sandbox (TestFlight) purchases | Credited too, marked "(sandbox)" in the log |

## One-time setup

### 1. Apple (App Store Connect)

1. **Business → Agreements:** accept the **Paid Apps Agreement** and fill in bank and tax details. Until it is
   "Active", no product can be bought, not even in TestFlight.
2. Optional but worth it: apply for the **App Store Small Business Program** (developer.apple.com/app-store/small-business-program):
   Apple then takes 15 % instead of 30 %.
3. **Apps → SwingAnalyzer → Monetization → In-App Purchases → +**:
   - Type: **Consumable**
   - Reference name: `10 credits`
   - Product ID: **`credits_10`** (exactly; the code uses it)
   - Price: **€0.99** (Apple's price points have no €1.00)
   - Localization (English): display name "10 credits", description "10 credits: 10 swing analyses or chat messages."
   - Review screenshot: a screenshot of the Account tab with the buy button (from TestFlight), and a review note.
4. **Users and Access → Integrations → In-App Purchase → Generate In-App Purchase Key**. Download the `.p8` file
   (only possible once) and note the **Key ID** and **Issuer ID**. RevenueCat needs them.

### 2. RevenueCat (app.revenuecat.com, free account)

1. Create a project "SwingAnalyzer" → **Add app → App Store**: bundle ID `ai.swinganalyzer.app`, upload the In-App
   Purchase Key (`.p8`, Key ID, Issuer ID) from step 1.4.
2. **Product catalog → Products → + New**: `credits_10` (RevenueCat may import it from App Store Connect).
   No entitlements or offerings are needed; the app asks for the product by id.
3. **API keys:** copy the **Apple public SDK key** (`appl_…`) and put it in `mobile/eas.json` under
   `build.production.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY`. It is a public key, so it may be committed. Without it the
   app simply shows no buy button.
4. **Integrations → Webhooks → + Add**:
   - URL: `https://swing-analyzer-ai.vercel.app/api/revenuecat/webhook`
   - Authorization header value: a long random string (make one with
     `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`)
   - Environment: both production and sandbox.

### 3. Vercel

Add **`REVENUECAT_WEBHOOK_AUTH`** = the same random string as the webhook's Authorization header value, then
redeploy. Without it the webhook answers 503 and RevenueCat retries later.

Check: RevenueCat → the webhook → **Send test event**. `npm run logs` should show `revenuecat.ignored: event TEST`
(a test event grants nothing). 401 means the header value and `REVENUECAT_WEBHOOK_AUTH` differ.

### 4. Build and test with a sandbox account

1. App Store Connect → **Users and Access → Sandbox → Testers → +**: a new email that is not an Apple ID yet.
2. Build (in `mobile/`): `npx.cmd eas-cli@latest build -p ios --profile production --auto-submit`.
   In-app purchases need this real build; Expo Go hides the buy button.
3. In TestFlight: Account tab → **Buy 10 credits – €0.99**. Apple's sheet says "[Sandbox]"; log in with the sandbox
   tester when asked. No money is charged. The credits appear within seconds.
4. `npm run logs` shows `revenuecat.granted … (sandbox)`.

## When the App Store review comes

Attach `credits_10` to the app version before submitting (see [app-store-connect.md](app-store-connect.md)); the first
in-app purchase is reviewed together with the app.
