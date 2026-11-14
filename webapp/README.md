# webapp (Angular)

The website. Angular 22 with standalone components and signals; plain CSS (design tokens in `src/styles.css`).

```bash
npm install        # also copies MediaPipe into public/mediapipe and downloads the pose model
npm start          # http://localhost:4200, with /api forwarded to the backend on :8000 (proxy.conf.json)
npm run build      # dist/webapp/browser, what Vercel serves
```

| Folder | What |
| --- | --- |
| `src/app/core/` | Login (`auth.ts`), every backend call (`api.ts`), the API's shapes (`types.ts`) |
| `src/app/analyse/` | The analysis in the browser: read the video, take frames, find the body, upload (`run-analysis.ts`) |
| `src/app/pages/` | One folder per page: home (+ uploader), login, analyses, analysis (+ chat), account, privacy, support |
| `src/app/shared/` | The swing arc on the front page |
| `public/` | Logo, tour-pro images, `mobile-pose.html` (the iPhone app finds body points through this page) |

The measurement code comes from `../packages/swing-core` (`@ai-swing/swing-core`, see `tsconfig.json`).
On Vercel, `vercel.json` forwards `/api/*` to the backend project, so the browser only talks to one address.
