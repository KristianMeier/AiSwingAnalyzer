/**
 * Builds the tour-pro reference from four still pictures instead of a filmed swing:
 *   npm run tour:reference:images
 *
 * Input (pictures/):
 *   1_address.webp, 2_top_of_swing.webp, 3_impact.webp, 4_finish.webp  - our own drawings, down the line,
 *     each with a white caption band on top ("Address", ...), which is cut off here.
 *   pose-landmarks.json - the 33 MediaPipe landmarks per picture, measured on the cut pictures with the same
 *     model the app uses (public/mobile-pose.html, `window.__detect`). The finish needed 20 % padding around the
 *     picture before the model found the body; coordinates are mapped back to the picture.
 *
 * Output: public/tour-pro/{address,top,impact,finish}.jpg and reference.json, the same format as
 * scripts/build-tour-reference.ts writes from a filmed clip, so nothing else in the app changes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { computeMetrics, type FramePose, type Landmark } from "../lib/metrics";
import { KEY_FRAME_NAMES, type KeyFrameName } from "../lib/analysis-schema";
import type { TourReference } from "../lib/tour-reference-types";

const ROOT = path.join(import.meta.dirname, "..");
const SRC = path.join(ROOT, "pictures");
const OUT = path.join(ROOT, "public", "tour-pro");
const PICTURES: Record<KeyFrameName, string> = {
  address: "1_address.webp",
  top: "2_top_of_swing.webp",
  impact: "3_impact.webp",
  finish: "4_finish.webp",
};

/** First row below the white caption band (plus a small margin). */
async function captionHeight(file: string): Promise<number> {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < Math.min(200, info.height); y++) {
    let coloured = 0;
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 3;
      if (data[i]! < 240 || data[i + 1]! < 240 || data[i + 2]! < 240) coloured++;
    }
    if (coloured > info.width * 0.9) return y + 4;
  }
  return 0;
}

async function main() {
  const landmarks = JSON.parse(readFileSync(path.join(SRC, "pose-landmarks.json"), "utf8")) as Record<
    KeyFrameName,
    { width: number; height: number; landmarks: Landmark[] }
  >;

  const frames: FramePose[] = [];
  for (const [idx, pos] of KEY_FRAME_NAMES.entries()) {
    const src = path.join(SRC, PICTURES[pos]);
    const meta = await sharp(src).metadata();
    const cut = await captionHeight(src);
    const width = meta.width!;
    const height = meta.height! - cut;
    await sharp(src).extract({ left: 0, top: cut, width, height }).jpeg({ quality: 88 }).toFile(path.join(OUT, `${pos}.jpg`));
    const lm = landmarks[pos];
    if (lm.width !== width || lm.height !== height) {
      throw new Error(`${pos}: pose-landmarks.json was measured on ${lm.width}x${lm.height}, the cut picture is ${width}x${height}.`);
    }
    frames.push({ idx, width, height, landmarks: lm.landmarks });
    console.log(`${pos.padEnd(8)} ${PICTURES[pos]} -> public/tour-pro/${pos}.jpg (${width}x${height}, caption ${cut} px cut)`);
  }

  const metrics = computeMetrics(frames, "right");
  const k = metrics.keyFrames;
  if (k.address !== 0 || k.top !== 1 || k.impact !== 2 || k.finish !== 3) {
    throw new Error(`The pictures were not read as address, top, impact, finish: ${JSON.stringify(k)}`);
  }
  const reference: TourReference = {
    name: "Tour pro",
    clipName: null,
    analysisId: null,
    handedness: "right",
    metrics,
    frames: Object.fromEntries(
      frames.map((f, i) => {
        const pos = KEY_FRAME_NAMES[i]!;
        return [pos, { file: `${pos}.jpg`, width: f.width, height: f.height, timeMs: null, landmarks: f.landmarks! }];
      }),
    ) as TourReference["frames"],
  };
  writeFileSync(path.join(OUT, "reference.json"), JSON.stringify(reference) + "\n");
  console.log("reference.json written:", JSON.stringify({ ...metrics, keyFrames: undefined }));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
