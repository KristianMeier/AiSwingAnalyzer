# From the original SwingAnalyzer project

Documents copied from the original Next.js project before it was retired. They describe the **original** setup, so some
details are outdated; the current setup is in `docs/SETUP.md` and `docs/HOW-IT-WORKS.md`.

| File | What is still useful | What is outdated |
| --- | --- | --- |
| `app-store-connect.md` | Store listing text, categories, age rating answers, App Privacy answers, screenshot sizes, review checklist | App name "SwingAnalyzer", old URLs (`swing-analyzer-ai.vercel.app`) |
| `RevenueCatAppleSetup.md`, `in-app-purchases.md` | How the Apple product `credits_10`, RevenueCat and the webhook fit together; sandbox testing; what to tell App Review | Vercel steps (now the Python backend), old webhook URL |
| `deployment_testflight.md` | What the first EAS build and submit looked like, shipping a new version | Commands are replaced by the EAS workflow in `mobile/.eas/workflows/testflight.yml` |
| `VERSION-2.md` | Stripe test mode, testing Stripe locally, "Seeing what went wrong", troubleshooting, "Before going public" | Next.js, Drizzle and the old Vercel project |
| `ARCHITECTURE.md` | The decisions section and the reasoning behind the measurements | Everything about Next.js and local Docker |
| `testflight-test-information.txt` | Text for TestFlight "Test Information" (already updated for the new app) | Demo password was removed; ask the owner |

Scripts from the original project are in `tools/original/` (not run by anything).
