# Setup: GitHub, Supabase, Vercel, Claude, payments and the iPhone app

Accounts and projects the app runs on, and how each one is set up.

Services used: GitHub, Supabase (database and image storage), Vercel (backend and web app), Anthropic (Claude), Stripe
(web payments), RevenueCat and Apple (iPhone payments), Expo EAS (iPhone builds). Payments in detail: [PAYMENTS.md](PAYMENTS.md).
App Store listing: [APP-STORE.md](APP-STORE.md).

## 1. GitHub

Repository `KristianMeier/AiSwingAnalyzer` (private). Every push to `main` runs the tests (Actions tab) and, once
Vercel is connected, deploys the backend and the web app.

## 2. Supabase (project `ai-swing-analyzer`, region London, eu-west-2)

Done: Data API off, private bucket `frames` (10 MB, `image/jpeg`), S3 access key, and the
tables (`cd backend && uv run alembic upgrade head`). The values are in `backend/.env` (not in git).

Before going live, change the database password and the S3 key (both were shared in a chat): **Project Settings →
Database → Reset database password**, and **Storage → S3 Configuration** → new key, delete the old. Update
`backend/.env` and Vercel.

## 3. Claude

console.anthropic.com → **API keys → Create key**, named `ai-swing-analyzer`. Put it in `backend/.env` as
`ANTHROPIC_API_KEY=` and in Vercel (step 4). Keep the monthly spending limit.

## 4. Vercel: the backend (project `ai-swing-analyzer-api`)

1. vercel.com → **Add New → Project** → import **AiSwingAnalyzer**.
2. **Project name: `ai-swing-analyzer-api`** (the web app forwards `/api` to `https://ai-swing-analyzer-api.vercel.app`;
   if the name is taken, change the address in `webapp/vercel.json`).
3. **Root Directory: `backend`**. Framework: FastAPI (detected).
4. **Environment Variables** (Settings → Environment Variables), mark secrets as Sensitive:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | from `backend/.env` (transaction pooler, port 6543) |
   | `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET` | from `backend/.env` |
   | `JWT_SECRET` | from `backend/.env` |
   | `ANTHROPIC_API_KEY` | step 3 |
   | `APP_URL` | `https://ai-swing-analyzer.vercel.app` |
   | `CORS_ORIGINS` | `["https://ai-swing-analyzer.vercel.app"]` |
   | `PAYMENTS_PROVIDER` | `stripe` (or `mock` while testing: "Buy" then adds credits for free) |
   | `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | step 6 |
   | `REVENUECAT_WEBHOOK_AUTH` | step 6 |

5. Deploy. Check `https://ai-swing-analyzer-api.vercel.app/api/health` → `{"status":"ok",…}`. The function runs in
   London (`lhr1`, set in `backend/vercel.json`), next to the database. Redeploy after every variable change.

## 5. Vercel: the web app (project `ai-swing-analyzer`)

1. **Add New → Project** → AiSwingAnalyzer again. **Project name: `ai-swing-analyzer`** (the iPhone app uses
   `https://ai-swing-analyzer.vercel.app`; if the name is taken, change `mobile/src/lib/config.ts` and `mobile/eas.json`).
2. **Root Directory: `webapp`**, framework Angular. Leave "Include files outside the root directory" on (the web app
   uses `packages/swing-core`). No environment variables are needed.
3. Deploy, then open the address: create an account and analyse a swing.

## 6. Payments

- **Stripe** (website): Developers → Webhooks → add an endpoint `https://ai-swing-analyzer-api.vercel.app/api/stripe/webhook`
  for `checkout.session.completed`; put its signing secret in Vercel as `STRIPE_WEBHOOK_SECRET`, and the existing
  `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` (€1 for 10 credits).
- **RevenueCat** (iPhone app): Integrations → Webhooks → change the URL to
  `https://ai-swing-analyzer-api.vercel.app/api/revenuecat/webhook`; put the same Authorization value in Vercel as
  `REVENUECAT_WEBHOOK_AUTH`.

## 7. The iPhone app: builds from your phone

1. expo.dev → project **swinganalyzer** → **GitHub** → connect `KristianMeier/AiSwingAnalyzer`, **base directory
   `mobile`**.
2. Then, from any browser (also on the phone): expo.dev → the project → **Workflows** → **TestFlight** → Run. It
   builds the app and sends it to TestFlight (`mobile/.eas/workflows/testflight.yml`).


## Developing from your phone

- **Claude Code** (claude.ai/code, or the Claude app) works directly on the GitHub repository: describe a change, it
  works on a branch and opens a pull request.
- **Vercel preview deployments**: every branch gets its own address for the web app and the backend.
- **github.dev** (press `.` on the repository page) for editing yourself.
- **EAS Workflows** (section 7) for new TestFlight builds.
