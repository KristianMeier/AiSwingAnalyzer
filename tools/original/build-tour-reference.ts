/**
 * Builds the tour-pro reference that every student swing is compared with.
 *
 * Run the pro's down-the-line clip through the app first, then:
 *   npm run tour:reference -- <analysisId> "Tour pro"
 *
 * Writes public/tour-pro/{address,top,impact,finish}.jpg (clean frames, no overlay)
 * and public/tour-pro/reference.json (landmarks per frame and the pro's measurements).
 * The app reads these at runtime; nothing else needs to change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { analyses, frames } from "../lib/db/schema";
import { KEY_FRAME_NAMES } from "../lib/analysis-schema";
import type { TourReference } from "../lib/tour-reference-types";
import { connect, ROOT, storage } from "./test-lib";

async function main() {
  const [analysisId, name = "Tour pro"] = process.argv.slice(2);
  if (!analysisId) throw new Error('Usage: npm run tour:reference -- <analysisId> "Name"');
  const { db, close } = connect();
  const s3 = storage();
  try {
    const [a] = await db.select().from(analyses).where(eq(analyses.id, analysisId));
    if (!a || a.status !== "complete" || !a.metrics) throw new Error("Analysis not found or not finished.");
    if (a.metrics.cameraView !== "down-the-line") throw new Error("The reference must be filmed down the line.");
    const k = a.metrics.keyFrames;
    const rows = await db
      .select()
      .from(frames)
      .where(and(eq(frames.analysisId, a.id), inArray(frames.idx, [k.address, k.top, k.impact, k.finish])));

    const dir = path.join(ROOT, "public", "tour-pro");
    mkdirSync(dir, { recursive: true });
    const out: TourReference = {
      name,
      clipName: a.clipName,
      analysisId: a.id,
      handedness: a.handedness,
      metrics: a.metrics,
      frames: {} as TourReference["frames"],
    };
    for (const pos of KEY_FRAME_NAMES) {
      const row = rows.find((r) => r.idx === k[pos]);
      if (!row?.landmarks) throw new Error(`No landmarks for the ${pos} frame.`);
      const file = `${pos}.jpg`;
      writeFileSync(path.join(dir, file), await s3.read(row.storageKey));
      out.frames[pos] = { file, width: row.width, height: row.height, timeMs: row.timeMs, landmarks: row.landmarks };
      console.log(`${pos.padEnd(8)} frame ${row.idx} (${row.timeMs} ms) -> public/tour-pro/${file}`);
    }
    writeFileSync(path.join(dir, "reference.json"), JSON.stringify(out) + "\n");
    console.log(`reference.json written for ${name} (${a.clipName}).`);
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
