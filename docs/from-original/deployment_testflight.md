# Deployment: the iPhone app on TestFlight

This explains what happened the first time the mobile app was put on TestFlight (13 November 2026): what each
command did, what was created where, and how to ship the next version.

## The big picture

```
your PC (mobile/)  ──eas build──▶  Expo's cloud Mac  ──▶  .ipa file (the finished iPhone app)
                                                             │
                                          eas submit ────────┘
                                                             ▼
                                   Apple App Store Connect  ──▶  TestFlight  ──▶  your iPhone
```

- **Expo Go** (used so far) is a ready-made app that runs our JavaScript. Fine for development, but you cannot give
  it to other people and it is not "our" app.
- **A real iPhone app** must be compiled on a Mac with Xcode and signed with Apple certificates. We have no Mac, so
  **EAS Build** (Expo Application Services) does it on a Mac in Expo's cloud.
- **TestFlight** is Apple's way of installing test versions on iPhones before the App Store. Internal testers (you
  and people on your developer team) need no review from Apple.

Three accounts are involved:

| Account | What it is | Used for |
| --- | --- | --- |
| Expo account (`kristianmeier`) | Free account on expo.dev | Runs the build in the cloud, stores certificates and build history |
| Apple Developer Program | The paid Apple membership (USD 99/year), team `Kristian Meier (Individual)` | Allowed to sign apps and publish them |
| App Store Connect | Apple's website for your apps (appstoreconnect.apple.com), same Apple ID | Where the app, its builds and TestFlight live |

## What was prepared in the code first

| File | What | Why |
| --- | --- | --- |
| `mobile/eas.json` | A `production` build profile with `autoIncrement`, the backend URL, and a submit section | Tells EAS how to build and where to send it |
| `mobile/app.json` | `bundleIdentifier: ai.swinganalyzer.app` | The app's permanent ID at Apple. **Can never be changed** for this app |
| `mobile/app.json` | `ITSAppUsesNonExemptEncryption: false` | Answers Apple's export-encryption question once (the app only uses normal HTTPS), so it is not asked on every upload |

## What happened, step by step

### 1. `npx.cmd eas-cli@latest login`

- `npx.cmd` downloads and runs the EAS command-line tool (`eas-cli`) without installing it permanently. The `.cmd`
  is needed on this PC because PowerShell blocks `.ps1` scripts (that is also why plain `npm install` failed in
  PowerShell; `npm.cmd install` works).
- The `npm warn deprecated …` lines are about old packages *inside* eas-cli. Harmless; ignore them.
- A browser opened and you logged in to your **Expo** account. The PC is now remembered as logged in.

### 2. `npx.cmd eas-cli@latest build -p ios --profile production`

`-p ios` = build for iPhone; `--profile production` = use the `production` section of `eas.json`.

1. **"Detected that your app uses Expo Go"** – just a warning that we develop with Expo Go. Harmless.
2. **"EAS project not configured" → yes** – created the project `@kristianmeier/swinganalyzer` on expo.dev and wrote
   its ID into `mobile/app.json` (`extra.eas.projectId`). EAS also added the Android camera permissions and a router
   default to `app.json` at the same time.
3. **"Initialized buildNumber with 1"** – every upload to Apple needs a new build number. Because of
   `autoIncrement` + `appVersionSource: remote`, EAS stores the number and counts up by itself (1, 2, 3 …). The
   *version* the user sees (`1.0.0`) only changes when we change `version` in `app.json`.
4. **Apple login** – Apple ID, password and a two-factor code. The first code was mistyped (`Invalid code`), the
   second worked. The password was saved in the Windows credential store on this PC (not on Expo's servers), and an
   Apple session cookie in `C:\Users\kmia\.app-store\`, so the next login is automatic.
5. **"Bundle identifier registered ai.swinganalyzer.app"** – EAS registered the app ID in your Apple developer
   account (the "Identifiers" page at developer.apple.com). This is the step the guide said to do by hand.
6. **Distribution certificate → yes** – a digital certificate that proves the app comes from *your* developer
   account. Valid until 13 November 2027. Stored by Expo ("remote iOS credentials").
7. **Provisioning profile → yes** – a file from Apple that ties together *this app ID* + *this certificate* + "may
   be distributed via App Store/TestFlight". Also valid until 13 November 2027.
8. **"Compressed project files (36.8 MB)" / "Uploaded to EAS"** – the whole git repository was zipped and uploaded,
   because the app uses the shared measurement code in `../lib`.
9. **Build in progress → Build finished** – on Expo's Mac: install npm packages, install iOS libraries ("pods"),
   compile with Xcode and sign. The result is an **`.ipa` file** (an iPhone app package). Build history and logs:
   expo.dev → project `swinganalyzer` → Builds.

### 3. `npx.cmd eas-cli@latest submit -p ios`

1. **"Select a build from EAS"** – picked the build that had just finished.
2. **Apple login** – reused the saved session; no new code needed.
3. **"App name SwingAnalyzer is already taken"** – app names are unique across the whole App Store, and someone else
   has "SwingAnalyzer". EAS created the app in App Store Connect as **"SwingAnalyzer (7c3ed8)"**. This name only
   matters in the App Store; on the iPhone the icon still says "SwingAnalyzer" (from `app.json`). Change it in App
   Store Connect → App Information before a public release (e.g. "SwingAnalyzer AI").
   The app's App Store Connect ID is **6834540800** (now in `eas.json` as `ascAppId`, so this lookup is skipped next
   time).
4. **"TestFlight group created: Team (Expo)"** and **"TestFlight access enabled"** – an internal tester group with
   you in it, so you get the build without adding yourself by hand.
5. **App Store Connect API key → yes, ADMIN** – a key that lets EAS upload builds to Apple without your password
   and two-factor code. Stored by Expo. It can be seen and revoked in App Store Connect → Users and Access →
   Integrations.
6. **"Scheduled iOS submission" / "waiting for an available submitter"** – the upload is in a queue at Expo and then
   sent to Apple. You may close the window (Ctrl+C); it continues in the cloud. Status: expo.dev → project →
   Submissions.

### 4. What happens next (no action needed)

1. Apple processes the build: **5–30 minutes**. You get an e-mail when it is done.
2. Install **TestFlight** from the App Store on the iPhone, log in with the same Apple ID, and the app appears
   there (or open the e-mail invitation). Tap **Install**.
3. TestFlight builds expire after **90 days**; just upload a new one before then.

## Shipping the next version

Commit your changes, then in `mobile/`:

```bash
npx.cmd eas-cli@latest build -p ios --profile production --auto-submit
```

`--auto-submit` runs the submit step automatically after the build. Certificates, profile, API key and app are
reused, so there are no questions; the build number goes up by itself. Change `version` in `app.json` (e.g.
`1.0.1`) when you want the visible version to change.

**When is a new build needed?** Always, for a TestFlight user to see changes in the app. Changes only on the
website/backend (Vercel) reach the app without a new build, because the app calls the live backend.

## Before a public App Store release

- Change the App Store name (the icon is our own logo, `pictures/logo-app-store.webp`).
- Apple guideline 3.1.1 is handled: the app shows credits but no purchase links or prices.
- App description, screenshots, privacy policy URL, privacy questionnaire, EU trader status, then submit for review.

## Where to find things

| What | Where |
| --- | --- |
| Builds, logs, submissions, credentials | expo.dev → account `kristianmeier` → project `swinganalyzer` |
| The app, TestFlight testers, app name | appstoreconnect.apple.com → Apps → SwingAnalyzer (7c3ed8) |
| App ID, certificates, profiles | developer.apple.com → Certificates, Identifiers & Profiles |
| Build config | `mobile/eas.json`, `mobile/app.json` |
