# Setup: GitHub, Supabase, Vercel, Claude, payments and the iPhone app

Everything here is separate from the original SwingAnalyzer: new repository, new Supabase project, new Vercel
projects. The original website and app keep running until you switch over (section 8).

| Step | Status |
| --- | --- |
| 1. GitHub repository `KristianMeier/AiSwingAnalyzer` | done |
| 2. Supabase project, bucket, keys; tables created (migration 0001) | done |
| 3. Claude API key | to do |
| 4. Vercel: backend project | to do |
| 5. Vercel: web app project | to do |
| 6. Payments: Stripe and RevenueCat webhooks pointing to the new backend | to do (at switch-over) |
| 7. iPhone app: EAS Workflows from GitHub | to do |
| 8. Switch over from the original SwingAnalyzer | to do |

## 1. GitHub

Repository `KristianMeier/AiSwingAnalyzer` (private). Every push to `main` runs the tests (Actions tab) and, once
Vercel is connected, deploys the backend and the web app.

## 2. Supabase (project `ai-swing-analyzer`, region London, eu-west-2)

Done: Data API off, private bucket `frames` (10 MB, `image/jpeg` and `application/pdf`), S3 access key, and the
tables (`cd backend && uv run alembic upgrade head`). The values are in `backend/.env` (not in git).

Before going live, change the database password and the S3 key (both were shared in a chat): **Project Settings →
Database → Reset database password**, and **Storage → S3 Configuration** → new key, delete the old. Update
`backend/.env` and Vercel.

## 3. Claude

console.anthropic.com → **API keys → Create key**, named `ai-swing-analyzer`. Put it in `backend/.env` as
`ANTHROPIC_API_KEY=` and in Vercel (step 4). Keep the monthly spending limit.

## 4. Vercel: the backend (project `ai-swing-analyzer-api`)

1. vercel.com → **Add New → Project** → import **AiSwingAnalyzer**.
2. **Project name: `ai-swing-analyzer-api`** (the web app forwards `/api` to `https://ai-swing-analyzer-api-mu.vercel.app`;
   if the name is taken, change the address in `webapp/vercel.json`).
3. **Root Directory: `backend`**. Framework: FastAPI (detected).
4. **Environment Variables** (Settings → Environment Variables), mark secrets as Sensitive:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | from `backend/.env` (transaction pooler, port 6543) |
   | `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET` | from `backend/.env` |
   | `JWT_SECRET` | from `backend/.env` |
   | `ANTHROPIC_API_KEY` | step 3 |
   | `APP_URL` | `https://ai-swing-analyzer-skgu.vercel.app` |
   | `CORS_ORIGINS` | `["https://ai-swing-analyzer-skgu.vercel.app"]` |
   | `PAYMENTS_PROVIDER` | `stripe` (or `mock` while testing: "Buy" then adds credits for free) |
   | `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | step 6 |
   | `REVENUECAT_WEBHOOK_AUTH` | step 6 |

5. Deploy. Check `https://ai-swing-analyzer-api-mu.vercel.app/api/health` → `{"status":"ok",…}`. The function runs in
   London (`lhr1`, set in `backend/vercel.json`), next to the database. Redeploy after every variable change.

## 5. Vercel: the web app (project `ai-swing-analyzer`)

1. **Add New → Project** → AiSwingAnalyzer again. **Project name: `ai-swing-analyzer`** (the iPhone app uses
   `https://ai-swing-analyzer-skgu.vercel.app`; if the name is taken, change `mobile/src/lib/config.ts` and `mobile/eas.json`).
2. **Root Directory: `webapp`**, framework Angular. Leave "Include files outside the root directory" on (the web app
   uses `packages/swing-core`). No environment variables are needed.
3. Deploy, then open the address: create an account and analyse a swing.

## 6. Payments (at switch-over, section 8)

- **Stripe** (website): Developers → Webhooks → add an endpoint `https://ai-swing-analyzer-api-mu.vercel.app/api/stripe/webhook`
  for `checkout.session.completed`; put its signing secret in Vercel as `STRIPE_WEBHOOK_SECRET`, and the existing
  `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` (€1 for 10 credits).
- **RevenueCat** (iPhone app): Integrations → Webhooks → change the URL to
  `https://ai-swing-analyzer-api-mu.vercel.app/api/revenuecat/webhook`; put the same Authorization value in Vercel as
  `REVENUECAT_WEBHOOK_AUTH`.

## 7. The iPhone app: builds from your phone

1. expo.dev → project **swinganalyzer** → **GitHub** → connect `KristianMeier/AiSwingAnalyzer`, **base directory
   `mobile`**.
2. Then, from any browser (also on the phone): expo.dev → the project → **Workflows** → **TestFlight** → Run. It
   builds the app and sends it to TestFlight (`mobile/.eas/workflows/testflight.yml`).

The app is the same App Store app as before (same bundle ID and Expo project); a new build simply replaces the old.

## 8. Switching over from the original SwingAnalyzer

Do this when the new web app works on Vercel.

1. **Move the data** (accounts, credits, analyses, purchases) from the old Supabase project to the new one. The tables
   have the same names and columns, so a database copy works (Supabase → Database → Backups, or `pg_dump` of the
   `public` schema data). The images in the old bucket can be copied with any S3 tool, or left behind (old analyses
   then show without images).
2. **Payments**: point Stripe and RevenueCat at the new backend (section 6).
3. **iPhone app**: run the TestFlight workflow (section 7). The new build talks to the new web address.
4. Keep the original project running until the new app build is approved, then archive it.

## Developing from your phone

- **Claude Code** (claude.ai/code, or the Claude app) works directly on the GitHub repository: describe a change, it
  works on a branch and opens a pull request.
- **Vercel preview deployments**: every branch gets its own address for the web app and the backend.
- **github.dev** (press `.` on the repository page) for editing yourself.
- **EAS Workflows** (section 7) for new TestFlight builds.
