/**
 * Saves the PDF report of finished analyses as numbered test reports:
 *   test-reports/test_001_front.pdf, test-reports/test_002_down_the_line.pdf, ...
 *
 * Usage:
 *   npm run test:reports                 # every finished analysis not saved yet
 *   npm run test:reports -- <analysisId> # specific analyses, in the given order
 *   npm run test:reports -- --since 2026-11-13T14:00
 *
 * The number keeps counting across runs (see test-reports/index.json), so the
 * folder is a history of every test we have run.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, asc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { analyses } from "../lib/db/schema";
import { calculateScore } from "../lib/score";
import { connect, pad, readManifest, REPORTS_DIR, slug, storage, writeManifest } from "./test-lib";

async function main() {
  const args = process.argv.slice(2);
  const sinceIdx = args.indexOf("--since");
  const since = sinceIdx >= 0 ? new Date(args[sinceIdx + 1]!) : null;
  const ids = args.filter((a, i) => !a.startsWith("--") && (sinceIdx < 0 || i !== sinceIdx + 1));

  const manifest = readManifest();
  const saved = new Set([...manifest.tests.map((t) => t.analysisId), ...manifest.ignored.map((i) => i.analysisId)]);
  const { db, close } = connect();
  const s3 = storage();

  try {
    const conditions = [eq(analyses.status, "complete"), isNotNull(analyses.reportKey)];
    if (ids.length) conditions.push(inArray(analyses.id, ids));
    if (since) conditions.push(gte(analyses.createdAt, since));
    let rows = await db.select().from(analyses).where(and(...conditions)).orderBy(asc(analyses.createdAt));
    if (ids.length) rows = ids.map((id) => rows.find((r) => r.id === id)).filter((r) => !!r);
    rows = rows.filter((r) => !saved.has(r.id));

    if (rows.length === 0) {
      writeManifest(manifest); // keeps README.md in sync with index.json
      console.log("No new finished analyses with a report. Run a swing through the app first.");
      return;
    }

    mkdirSync(REPORTS_DIR, { recursive: true });
    let next = Math.max(0, ...manifest.tests.map((t) => t.number)) + 1;
    for (const a of rows) {
      const name = slug(a.clipName ?? a.metrics?.cameraView ?? "clip");
      const file = `test_${pad(next, 3)}_${name}.pdf`;
      writeFileSync(path.join(REPORTS_DIR, file), await s3.read(a.reportKey!));
      manifest.tests.push({
        number: next,
        file,
        analysisId: a.id,
        clipName: a.clipName,
        cameraView: a.metrics?.cameraView ?? null,
        kind: a.kind,
        model: a.model,
        score: a.score,
        checks: a.metrics ? calculateScore(a.metrics).checks : null,
        analysedAt: a.createdAt.toISOString(),
        savedAt: new Date().toISOString(),
      });
      console.log(`saved ${file}  (analysis ${a.id.slice(0, 8)}, ${a.metrics?.cameraView ?? "?"}, score ${a.score})`);
      next += 1;
    }
    writeManifest(manifest);
    console.log(`\n${rows.length} report(s) saved in test-reports/. Index: test-reports/README.md`);
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
