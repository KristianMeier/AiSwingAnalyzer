# Scripts from the original project (TypeScript, Next.js era)

Kept for reference; nothing here runs in the new project. If one of them is needed, port it to Python in `backend/scripts/`.

| File | What it did | Port to the new project? |
| --- | --- | --- |
| `build-tour-reference.ts`, `build-tour-reference-images.ts` | Measured the four tour-pro drawings and wrote the reference values and images now stored in `backend/app/tour_pro/` | Only if the tour-pro pictures are ever changed |
| `evaluate.ts`, `save-test-reports.ts` | Ran the analysis on test videos and judged / saved the output (evaluation of Claude's advice) | Worth porting: a quality check for the new beginner prompts |
| `create-demo-account.ts` | Created the App Review demo account in the old database | No: the demo account now exists in the new database |
| `report.ts` | PDF report of an analysis (pdf-lib). It was never part of the new app | Optional feature for later |
