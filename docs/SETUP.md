# Setup: GitHub, Supabase, Vercel and EAS

Everything here is separate from the original SwingAnalyzer: new repository, new Supabase project, new Vercel
projects. The original app and website keep running untouched.

## 1. GitHub

1. github.com → **New repository**: name **`AiSwingAnalyzer`**, **Private**, and **no** README, .gitignore or
   licence (the repository must be empty, the code is already here).
2. Send the repository URL. The local repository is then connected and pushed:
   `git remote add origin https://github.com/<you>/AiSwingAnalyzer.git` and `git push -u origin main`.

## 2. Supabase (new project)

1. supabase.com → **New project**: name `ai-swing-analyzer`, region **West EU (London), eu-west-2** (the project was created there). Generate a
   strong database password and save it in your password manager.
2. **Project Settings → Data API**: turn the Data API **off** (the backend talks to Postgres directly). Keep
   automatic RLS on.
3. **Storage → New bucket**: name **`frames`**, **Private**, file size limit **10 MB**, allowed MIME types
   **`image/jpeg`** and **`application/pdf`** (the PDF type was missing in the original project).
4. **Storage → S3 Configuration → New access key**. Note the **endpoint**
   (`https://<project-ref>.storage.supabase.co/storage/v1/s3`), the **region**, the **access key id** and the
   **secret** (shown once).
5. **Connect** (top bar) → copy two connection strings, with your password filled in:
   - **Transaction pooler** (port **6543**) → `DATABASE_URL` (used by the backend on Vercel)
   - **Session pooler** (port **5432**) → `DATABASE_URL_MIGRATIONS` (used to create the tables from your machine)
6. Put the values in **`backend/.env`** (copy `backend/.env.example`). Do not paste them in a chat; the file is
   gitignored.

## 3. Vercel (two new projects from the same repository)

Do this after the first push to GitHub.

**Backend**

1. vercel.com → **Add New → Project** → import **AiSwingAnalyzer**.
2. Project name `ai-swing-analyzer-api`, **Root Directory: `backend`**. Framework preset: FastAPI (detected).
3. **Environment Variables**: the values from `backend/.env` (mark secrets as Sensitive). `APP_URL` and
   `CORS_ORIGINS` get the web app's address once it exists.
4. Deploy. Check `https://ai-swing-analyzer-api.vercel.app/api/health` → `{"status":"ok",…}`.
5. Settings → Functions → region is set by `backend/vercel.json` to London (`lhr1`), next to the database.

**Web app** (when `webapp/` is built)

1. **Add New → Project** → AiSwingAnalyzer again, name `ai-swing-analyzer`, **Root Directory: `webapp`**,
   framework Angular.
2. `/api/*` is forwarded to the backend project (a rewrite in `webapp/vercel.json`), so the browser only talks to one
   address.

Every branch and pull request gets its own preview address on both projects, which also works from a phone.

## 4. Building the iPhone app without your computer (EAS Workflows)

Expo can run `eas build` and `eas submit` on its own servers, started from the expo.dev website or automatically on a
push. This is set up when the app is moved into `mobile/`:

- A workflow file `mobile/.eas/workflows/testflight.yml` builds the iOS app with the `production` profile and submits
  it to TestFlight.
- expo.dev → the project → **GitHub**: install the Expo GitHub app and connect the AiSwingAnalyzer repository
  (base directory `mobile`).
- Then: on your phone, open expo.dev → the project → **Workflows** → run "TestFlight", or push to a release branch.
  The Apple credentials and App Store Connect API key are already stored at Expo from the first builds.

## 5. Developing from your phone

- **Claude Code on the web / in the Claude app** (claude.ai/code) works on the GitHub repository directly: describe
  the change, it works on a branch and opens a pull request.
- **Vercel preview deployments** show each branch on its own address, so you can try the change on the phone before
  merging.
- **github.dev** (press `.` on the repository page) or GitHub Codespaces for editing yourself.
- **EAS Workflows** (section 4) for new TestFlight builds.
