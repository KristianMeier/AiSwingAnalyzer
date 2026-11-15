# AI Swing Analyzer: notes for Claude

A golf swing analyser: the user films a swing from behind, the device finds the body (MediaPipe), the backend
measures it, Claude writes beginner-friendly advice. A portfolio project ("AI developer"), live on the App Store
(TestFlight) with payments. Read `docs/HOW-IT-WORKS.md` (flow), `docs/CODE-GUIDE.md` (where things are) and
`docs/SETUP.md` (accounts, Vercel, payments) before changing things.

## Working rules (from the user)
- Reply to the user in **Danish**. Everything in the product, code, docs and commits is **English**.
- The user is not an experienced developer: explain what to click, one step at a time, with exact names.
- Do not stop to ask too much; finish the work. Commit and push when the user asks or has approved ("Ja, push").
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Audience is the beginner golfer, English only. Advice must be simple (no angles/percentages in user-facing text).
- Never print secrets in replies. `backend/.env` (real keys) is gitignored. Do not commit it.

## Layout
- `backend/` Python FastAPI (uv, SQLAlchemy, Alembic, bcrypt, PyJWT, boto3, stripe, anthropic). Vercel project `ai-swing-analyzer-api`.
- `webapp/` Angular 22 (standalone, signals). Vercel project `ai-swing-analyzer`; it forwards `/api` to the backend (`webapp/vercel.json`).
- `mobile/` Expo SDK 58 iOS app (bundle `ai.swinganalyzer.app`, Expo project `swinganalyzer`, App Store id 6834540800). Read `mobile/AGENTS.md`: Expo changes fast, check docs.expo.dev/versions/v58.0.0 before using Expo APIs.
- `packages/swing-core/` shared TypeScript measurement code; `backend/app/swing_core` is the Python port, proven identical by `fixtures/golden.json`. Change both together.
- Addresses: web `https://ai-swing-analyzer.vercel.app`, backend `https://ai-swing-analyzer-api.vercel.app`.
- Services: Supabase (London, own project: database + private bucket `frames`), Vercel, Stripe (test mode), RevenueCat (IAP `credits_10`), Anthropic (Haiku 5.5 free, Sonnet 5.5 paid/chat), Expo EAS, GitHub `KristianMeier/AiSwingAnalyzer` (private).

## CLIs available (Windows, Git Bash is the Bash tool; PowerShell also exists)
- **git** and **gh** (GitHub CLI, logged in). In Bash run `export PATH="$PATH:/c/Program Files/GitHub CLI"` first. CI status: `gh run list`.
- **uv** for the backend. Always `export UV_DEFAULT_INDEX=https://pypi.org/simple` (the default index is an unreachable mirror).
  Tests: `cd backend && uv run pytest -q` (48 tests, embedded Postgres, fake storage and fake Claude, about 90 s).
  Run locally: `uv run uvicorn app.main:app --port 8000`. Migrations: `uv run alembic upgrade head` (uses `DATABASE_URL_MIGRATIONS`, session pooler port 5432).
  Logs from the live system: `backend/scripts/logs.py`.
- **node / npm / npx.cmd** (use `npx.cmd` on Windows). Webapp: `cd webapp && npx.cmd ng build`, dev: `npx.cmd ng serve --proxy-config proxy.conf.json --port 4200`. swing-core tests: `cd packages/swing-core && npm test`.
- **Mobile**: `cd mobile && npx.cmd tsc --noEmit` (typecheck) and `npx.cmd expo export --platform ios --output-dir /tmp/exp` (bundle check). Install packages with `npx.cmd expo install <pkg>`. Cannot be run on a device from here.
- **eas-cli** (`npx.cmd eas-cli@latest ...`, already logged in as `kristianmeier`): `workflow:run .eas/workflows/testflight.yml`, `workflow:list`, `workflow:view <id>`, `workflow:logs <id>`, `build:list`. The TestFlight workflow builds with profile `production` and submits to TestFlight. The Expo project is connected to GitHub with base directory `/mobile`.
- **curl** for live checks, e.g. `curl https://ai-swing-analyzer.vercel.app/api/health`.
- **vercel** CLI (logged in; projects linked in `backend/` and `webapp/`). On Windows PowerShell use `vercel.cmd` (script execution is disabled). Useful: `vercel.cmd ls`, `vercel.cmd logs --since 30m`, `vercel.cmd project ls`. `vercel link` writes a gitignored `.env.local`.
- **stripe** CLI (winget install, logged in to the **sandbox** "Kristian Meier sandbox", never live). Not on PATH in an old shell; full path: `C:UserskmiaAppDataLocalMicrosoftWinGetPackagesStripe.StripeCli_Microsoft.Winget.Source_8wekyb3d8bbwestripe.exe`. Works: `products list`, `events list`. `stripe trigger checkout.session.completed` fails (Managed Payments); test purchases through the real site with card 4242 4242 4242 4242 instead.
- EAS: `workflow:list`/`workflow:runs` flags differ, use `--help`; `build:list --platform ios --limit 3 --non-interactive` and `submit:list --platform ios --limit 2` work.
- There is NO `python` on PATH (the Microsoft Store shim): run Python only through `uv run`. No Supabase CLI; the database goes through Alembic/SQLAlchemy.
- Browser tools: the built-in browser pane can test the webapp on localhost; set viewport back to desktop afterwards.

## Pitfalls
- Bash heredocs or `node -e` with backticks/quotes often break. Write files with the Write tool (or a small script file in the scratchpad) instead.
- JSON files for Vercel must be valid JSON (a `\.` regex needs `\\.`).
- Vercel env changes only apply after a redeploy. `CORS_ORIGINS` is a JSON list string.
- Guest users have fake emails `guest-<uuid>@guest.invalid`; deleted after 14 days.
- Backend `maxDuration` is 120 s in `backend/vercel.json` (an analysis takes about 30 s). If Vercel refuses 120, use 60.

## State (15 Nov 2026)
Done: backend, webapp (new result design, guest mode), mobile (dark theme, new result screen, guest, intro screen from `mobile/assets/splash.png`), Vercel deploys for backend and webapp (health OK), Stripe webhook points to the new site, RevenueCat webhook URL changed to `https://ai-swing-analyzer.vercel.app/api/revenuecat/webhook`, demo account `app-review@swinganalyzer.ai` created in the new database (the owner has the password; it is not in git).

Web Stripe purchase tested OK (10 credits). iOS build 4 (commit 7fbfed8, new backend and web addresses) was built and submitted to TestFlight on 15 Nov.

Note: the backend still answers `/api/mobile/...` (aliases of `/api/auth/...`) because TestFlight build 4 uses them. Remove the aliases in `backend/app/api/auth.py` and `backend/tests/test_auth.py` once a newer build (which uses `/api/auth/...`) has replaced build 4.

Next, in order:
1. (done) EAS TestFlight workflow run.
2. Test on the iPhone: guest, login, an analysis, sandbox purchase of 10 credits (check credits +10, which proves RevenueCat -> new backend).
3. In App Store Connect: privacy/support URLs are updated; submit the new build for review.
4. Retire the old Vercel and Supabase projects once the new build is approved.
5. Before going live: rotate the database password, the S3 key, the JWT secret and the Anthropic key (all were shared in chat); update `backend/.env` and Vercel, redeploy. Set Stripe live keys at launch.
6. Nice to have: screenshots of the new web app in `README.md`, store screenshots (see `docs/COMPETITOR-ANALYSIS.md`, competitor images are in `design-reference/`, gitignored), token/cost logging.
