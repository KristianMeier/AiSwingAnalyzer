# Code guide

How the code in this repository is written, so it stays easy to read for someone who is not an experienced
developer. Everyone working on it follows these rules, including Claude.

## The rules

1. **One file does one thing.** A file for the routes, one for the logic, one for the database tables. Many small
   files are better than a few big ones. If a file passes about 200 lines, split it.
2. **The same shape everywhere.** In the backend a request always goes the same way:

   ```
   route (app/api/…)  →  service (app/services/…)  →  database (app/db/…)
   receives the call     does the work                 reads and writes tables
   checks login          (the business rules)
   ```

   Learn one feature and you can read them all.
3. **Every file starts with a short explanation** in plain English: what it does and who uses it.
4. **Comments explain *why*, not *what*.** The code already says what happens. A comment is for the reason:
   "Images go straight to Supabase, because Vercel cannot receive large uploads."
5. **Clear names.** `spend_one_credit`, not `dec_cr`. Functions say what they do; variables say what they hold.
6. **No clever shortcuts.** Plain `if` statements, one step per line, no tricks to save a line.
7. **Messages users see** say what happened and what to do next: "Videos can be at most 3 seconds long. Please
   choose a shorter clip." Not "Error 413".
8. **Secrets never go in code or git.** They live in `.env` locally and in Vercel's settings online.
9. **Tests next to every rule that matters** (credits, payments, measurements). A test is also an example of how
   the code is meant to be used.

## Where things live

```
backend/app/
├── main.py            Starts the API and lists the route files it uses
├── config.py          Settings read from environment variables (.env / Vercel)
├── api/               Routes: one file per area (health, auth, analyses, chat, payments)
├── services/          The work: one file per area, called by the routes
├── db/                Database: tables (models) and the connection
└── swing_core/        The swing measurements (Python copy of packages/swing-core)

webapp/src/app/        Angular: one folder per page, shared components and services
mobile/src/            Expo app: screens in app/, shared code in lib/ and components/
packages/swing-core/   The swing measurements in TypeScript, used by the web app and the iPhone app
```

## Running things

| What | Command | Where |
| --- | --- | --- |
| Measurement tests (TypeScript) | `npm run test:core` | repository root |
| Backend tests (starts its own temporary database) | `uv run pytest` | `backend/` |
| Backend on your machine | `uv run fastapi dev app/main.py` | `backend/` |
| Rewrite the shared test data after changing swing-core | `npm run golden` | repository root |

## Glossary

| Word | Meaning here |
| --- | --- |
| **API** | The backend's list of addresses the apps can call, e.g. `POST /api/analyses`. |
| **Route / endpoint** | One of those addresses and the code that answers it. |
| **GET / POST** | GET reads something; POST sends something to be created or done. |
| **Backend** | The server code (FastAPI, Python). It holds the secrets and talks to the database and Claude. |
| **Frontend** | What runs on the user's device: the Angular web app and the iPhone app. |
| **FastAPI** | The Python library the backend is built with. |
| **Angular** | The framework the web app is built with. |
| **Expo / React Native** | What the iPhone app is built with. |
| **Supabase** | Our database (Postgres) and file storage, as an online service. |
| **Postgres** | The database: tables of users, analyses, purchases… |
| **Table / row / column** | A table is like a spreadsheet: one row per user, one column per field. |
| **Migration** | A small script that changes the database's tables (add a table, add a column), run once. |
| **Model** | The Python description of a database table. |
| **Service** | Backend code that does the work for one area, e.g. spending a credit. |
| **Token** | A signed piece of text the app gets at login and sends with every call, so the backend knows who it is. |
| **Signed URL** | A web address that allows one upload or download for a few minutes, without a password. |
| **Webhook** | A call *to* our backend from another service (Stripe, RevenueCat) saying "a payment happened". |
| **Environment variable** | A setting outside the code (e.g. the database address), set in `.env` or in Vercel. |
| **`.env`** | The local file with environment variables. Never in git. |
| **Deploy** | Put a new version online (Vercel for web and backend, EAS for the iPhone app). |
| **CI** | GitHub runs the tests on every push, so a mistake is caught before it goes online. |
| **Landmark** | One of 33 points on the body (shoulder, hip, knee…) that MediaPipe finds in an image. |
| **Key frame** | One of the four moments compared: address, top, impact, finish. |
| **Golden data** | Fixed inputs and expected numbers that both the TypeScript and the Python measurements must reproduce. |
| **Credit** | What a full analysis or a chat message costs. New accounts get 5. |
