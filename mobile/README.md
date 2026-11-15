# mobile (Expo / React Native)

The iPhone app. It talks to the web app's address (`EXPO_PUBLIC_API_URL`, default `https://ai-swing-analyzer-skgu.vercel.app`),
which serves `/mobile-pose.html` and the tour-pro images and forwards `/api` to the backend. It measures swings with
the same code as the website: `../packages/swing-core`, imported as `@ai-swing/swing-core`.

This is the same app as in the original SwingAnalyzer (same bundle ID `ai.swinganalyzer.app`, same Expo project,
same App Store Connect app), moved here. A new build from this folder replaces the one in TestFlight.

## Run it on your iPhone (Expo Go, for development)

```bash
npm install
npx expo start          # scan the QR code with the iPhone camera (same Wi-Fi, or add --tunnel)
```

Buying credits needs a real build (Expo Go hides the button).

## Build for TestFlight

**From your phone:** expo.dev → project `swinganalyzer` → **Workflows** → **TestFlight** → Run. The workflow
(`.eas/workflows/testflight.yml`) builds on Expo's servers and sends the build to TestFlight. One-time setup:
expo.dev → the project → **GitHub** → connect `KristianMeier/AiSwingAnalyzer` with base directory `mobile`.

**From a computer** (in this folder; on Windows use `npx.cmd`):

```bash
npx eas-cli@latest build -p ios --profile production --auto-submit
```

## How an analysis works on the phone

| Step | How | Code |
| --- | --- | --- |
| Video | Recorded with `expo-camera` (muted, max 3 s) or picked from Photos. Never uploaded. | `src/app/record.tsx`, `src/app/(tabs)/index.tsx` |
| Frames | `expo-video` thumbnails at the planned times, saved as JPEG with `expo-image-manipulator` | `src/lib/analyse.ts` |
| Body points | A hidden WebView loads `/mobile-pose.html` (same MediaPipe model as the website) | `src/lib/pose.tsx` |
| Check | `computeMetrics` from swing-core rejects face-on or unclear clips before any credit is used | `@ai-swing/swing-core` |
| Upload | Signed links straight to Supabase Storage (`File.upload`) | `src/lib/analyse.ts` |
| Analysis | `POST /api/analyses/:id/complete`; the backend measures again and asks Claude | backend |

**Login:** `POST /api/mobile/login` (or `/register`) gives a 30-day token, stored in the iOS keychain
(`expo-secure-store`) and sent as `Authorization: Bearer …`.

**Buying credits:** Apple in-app purchase through RevenueCat (`src/lib/iap.ts`, `src/components/BuyCredits.tsx`);
the backend adds the credits when RevenueCat's webhook arrives.

## Checks

```bash
npm run typecheck
npx expo export --platform ios     # bundles the app as for a device
```
