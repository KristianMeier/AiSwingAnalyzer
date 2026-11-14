# AI Swing Analyzer

Film a golf swing from behind (down the line) and compare it, position by position, with a tour pro. The device
finds the body in each frame, the backend measures six posture checks, and Claude explains what to work on.

This is the rewrite of SwingAnalyzer with a clear split into three parts. The original project keeps running
until this one does everything it does.

| Folder | What | Tech | Deployed to |
| --- | --- | --- | --- |
| [`backend/`](backend) | API: accounts, analyses, Claude, chat, payments, logs | Python, FastAPI | Vercel (Python function) |
| [`webapp/`](webapp) | The website | Angular | Vercel (static) |
| [`mobile/`](mobile) | The iPhone app | Expo / React Native | EAS → TestFlight / App Store |
| [`packages/swing-core/`](packages/swing-core) | The measurement code (key frames, six checks, score) used by the web app and the iPhone app | TypeScript, no dependencies | (a library) |
| [`docs/`](docs) | Setup and architecture | | |
| [`assets/`](assets) | Tour-pro drawings, logo, a sample clip | | |

## The measurement code exists twice, on purpose

The web app and the iPhone app measure the swing with `packages/swing-core` (TypeScript). The backend checks the
numbers again with a Python port. `packages/swing-core/fixtures/golden.json` holds fixed inputs and the numbers the
TypeScript code produces; the backend tests require the Python port to produce exactly the same. After changing
`swing-core`, run `npm run golden` and make the backend tests pass again.

## Run it

```bash
npm install && npm run test:core                  # swing-core and its tests
cd webapp && npm install && npm start             # the website on http://localhost:4200
cd mobile && npm install && npx expo start        # the iPhone app in Expo Go
```

```bash
cd backend
uv sync
uv run pytest
uv run fastapi dev app/main.py   # http://localhost:8000/api/health
```

Setup of Supabase, Vercel, GitHub and EAS: [docs/SETUP.md](docs/SETUP.md). How an analysis flows through the code: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md). How the code is written, and a glossary: [docs/CODE-GUIDE.md](docs/CODE-GUIDE.md).

## Status

- [x] Shared measurement code (TypeScript) and its Python copy, proven identical on the golden data
- [x] Backend (FastAPI): database, login, analyses, Claude, chat, payments (Stripe, RevenueCat), logs, delete account
- [x] Web app (Angular), tested end to end against the new Supabase
- [x] iPhone app moved in, using swing-core and the new address; TestFlight builds from expo.dev (EAS Workflows)
- [ ] Online: Claude key, the two Vercel projects, payment webhooks, then switch-over ([docs/SETUP.md](docs/SETUP.md))
