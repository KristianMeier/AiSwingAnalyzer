# Version 2: online with GitHub, Supabase, Vercel and Stripe

Version 2 is the same code as version 1. What changes is configuration:

| Area | Version 1 (local) | Version 2 (online) |
| --- | --- | --- |
| Running | Docker Compose | Vercel, built from GitHub |
| Database | `postgres:16` in Docker | Supabase Postgres (transaction pooler) |
| Images and reports | MinIO | Supabase Storage, private bucket `frames`, S3 protocol |
| Migrations | On start-up | `npm run db:migrate` once per release |
| Premium | Mock: "Test – You now have premium" | Stripe Checkout (test mode) + webhook |
| CI | – | GitHub Actions: typecheck, test, build on every push and PR |

What the code already handles for v2:

- **Stripe**: `PAYMENTS_PROVIDER=stripe` sends Buy Premium to Stripe Checkout. Credits are granted only by
  `POST /api/stripe/webhook` after the signature is verified; the checkout session id is the purchase's unique
  `provider_ref`, so a re-delivered webhook grants nothing.
- **Supabase Postgres**: prepared statements are turned off automatically on the transaction pooler (port 6543).
  All tables have row level security enabled (no policies), so Supabase's Data API cannot read them.
- **Supabase Storage**: uploads still go straight from the browser with SigV4-signed links; AWS SDK checksum
  parameters that non-AWS S3 servers may reject are turned off.
- **Vercel**: migrations do not run on cold starts; API routes that call Claude have `maxDuration` 60 s and the
  chat streams; rate limits are counted in Postgres so they hold across serverless instances; the tour-pro
  reference files are traced into the server bundle.

---

## 1. Supabase

1. Create a project. Note its **reference id** and **region**.
2. **Database → Connect**: copy two connection strings, with your database password filled in:
   - **Transaction pooler** (port **6543**) → `DATABASE_URL` in Vercel.
   - **Session pooler** (port **5432**) → used once below for migrations.
3. **Storage → New bucket**: name `frames`, **private** (not public).
4. **Storage → Settings → S3 Connection**: enable the S3 protocol and **create an access key**. Copy:
   - Endpoint → `S3_ENDPOINT` (looks like `https://<ref>.supabase.co/storage/v1/s3`)
   - Region → `S3_REGION`
   - Access key id and secret → `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`

   The S3 keys give full access to Storage. They go in Vercel only, never in the browser or the repo.
5. Run the migrations from your machine (session pooler, port 5432):

   ```bash
   MIGRATION_DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres" npm run db:migrate
   ```

   Run it again whenever a new migration is added under `drizzle/`.
6. Check the setup from your machine. Put the values in a git-ignored `.env.vercel` (same names as in Vercel),
   then:

   ```bash
   npm run check:v2
   ```

   It checks the database through the transaction pooler (tables, row level security, free-limit index) and
   storage (bucket, signed upload, signed download, private bucket), using a small test object it deletes again.
   `-- --keep-upload` also prints a signed upload link for testing an upload from a browser.

   Verified on 13 November 2026 against this project: all checks pass, and a browser PUT from another origin
   to the Supabase S3 endpoint succeeds (CORS is allowed), so uploads go straight from the browser as in v1.

## 2. Stripe (test mode)

1. Stay in **test mode** (sandbox).
2. **Product catalogue → Add product**: "SwingAnalyzer premium", one-time price **EUR 1**. Copy the price id
   (`price_…`) → `STRIPE_PRICE_ID`.
3. **Developers → API keys**: copy the secret key → `STRIPE_SECRET_KEY`. Check in the Dashboard that it is the
   test key.
4. The webhook comes after the first deploy (step 4).

## 3. Vercel

1. **Add New → Project** and import the GitHub repo. Framework preset: Next.js. No build settings to change.
2. **Settings → Environment Variables**:

   | Variable | Value |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | your Claude API key |
   | `DATABASE_URL` | Supabase transaction pooler URL (port 6543) |
   | `S3_ENDPOINT` | Supabase S3 endpoint |
   | `S3_REGION` | Supabase project region |
   | `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Supabase S3 access key |
   | `S3_BUCKET` | `frames` |
   | `AUTH_SECRET` | a new random value: `openssl rand -base64 32` |
   | `APP_URL` | `https://<your-app>.vercel.app` (no trailing slash) |
   | `PAYMENTS_PROVIDER` | `stripe` |
   | `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` | from step 2 |
   | `STRIPE_WEBHOOK_SECRET` | from step 4 |

   Leave `S3_PUBLIC_ENDPOINT` unset. `ANALYSIS_MODEL_FREE` and `ANALYSIS_MODEL_PAID` have defaults.
3. Deploy. During the install, `postinstall` copies the MediaPipe runtime and downloads the pose model into
   `public/mediapipe/`.

## 4. Stripe webhook

1. Stripe Dashboard → **Developers → Webhooks → Add endpoint**:
   `https://<your-app>.vercel.app/api/stripe/webhook`, event **`checkout.session.completed`**.
2. Copy the signing secret (`whsec_…`) → `STRIPE_WEBHOOK_SECRET` in Vercel, then **redeploy** so it takes effect.

## 5. Check the whole flow

1. Open the app, create an account.
2. Upload a down-the-line clip (e.g. `pictures/hcp45-golfer-down-the-line.mov`). If the upload fails,
   open the browser console and run `npm run check:v2` to see which part of storage is wrong.
3. Check the result page, the PDF report and the tour-pro comparison.
4. **Buy Premium** → Stripe Checkout → card `4242 4242 4242 4242`, any future date, any CVC. Back on the account
   page, the 10 credits appear within a few seconds (the page refreshes until the webhook has arrived).
   Stripe → Webhooks shows the delivery with status 200.
5. Run a full analysis and send a chat message.
6. Optional: decline cards `4000 0000 0000 0002` (generic) and `4000 0000 0000 9995` (insufficient funds) grant
   nothing.

Test cards from [Stripe: Testing](https://docs.stripe.com/testing).

## Testing Stripe locally (optional)

Set `PAYMENTS_PROVIDER=stripe` and the `STRIPE_*` keys in your local `.env`, then forward webhooks with the
Stripe CLI, which prints a signing secret to use as `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## Seeing what went wrong

The app writes failures and timings to an `app_events` table in its own database, from the server and from
users' browsers (including failures that never reach the server, such as a storage upload or a Vercel timeout).
Read them from your machine:

```bash
npm run logs                       # latest 30 events from production (.env.vercel)
npm run logs -- --errors           # warnings and errors only
npm run logs -- --analysis <id>    # one analysis: its current state and everything logged about it
npm run logs:local                 # the local Docker version
```

Each completed analysis logs how long each step took (`verifyMs`, `saveLandmarksMs`, `readImagesMs`, `claudeMs`,
`reportMs`, `totalMs`), so a slow step shows up before it turns into a timeout. No video, images or secrets are
logged. Vercel's own runtime logs (Project → Logs) show the same lines on the console.

Analyses that never finish (a closed tab, or a function stopped by a timeout) are removed automatically the next
time that user uploads, after 10 minutes: their credit is refunded and a stuck free analysis is freed.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Analysis hangs, then fails; only a few frames saved | Queries pipelined through the transaction pooler hang. The app turns pipelining off on port 6543 (`max_pipeline: 1`); check `DATABASE_URL` uses that port. |
| Everything is slow | The functions run far from the database. `vercel.json` pins them to `arn1` (Stockholm) next to Supabase `eu-north-1`; change both together. |
| `prepared statement … does not exist` | A transaction-mode pooler on a port other than 6543. Add `?pgbouncer=true` to `DATABASE_URL` so the app turns prepared statements off. |
| `relation "users" does not exist` | Migrations were not run against Supabase (section 1, step 5). |
| Upload fails in the browser | Run `npm run check:v2`: it tests the bucket, keys, region and signed links. |
| Credits never arrive after paying | Webhook URL or `STRIPE_WEBHOOK_SECRET` wrong, or not redeployed after setting it. Stripe → Webhooks shows the error. |
| Analysis times out | The Claude call took longer than 60 s; try again. Raise `maxDuration` in `app/api/analyses/[id]/complete/route.ts` if your Vercel plan allows. |

## Before going public

The tour-pro reference (`public/tour-pro/`) is built from our own drawings in `pictures/`, so it can be used in public.
