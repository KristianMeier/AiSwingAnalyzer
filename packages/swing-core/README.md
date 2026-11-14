# @ai-swing/swing-core

The swing measurement code, shared by the web app and the iPhone app. Dependency-free TypeScript.

- `metrics.ts`: key frames (address, top, impact, finish), camera-view check, the six down-the-line measurements
- `score.ts` + `reference-ranges.ts`: checks in range, score, labels
- `sampling.ts`: which video times to take frames at (20 even + the rest in the downswing)
- `quota.ts`: limits shared with the backend (3 s, 30 frames, credits)

`npm test` runs the tests. `npm run golden` rewrites `fixtures/golden.json`, the numbers the Python backend must match.
