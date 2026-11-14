// Copies the MediaPipe runtime (the body-point model's engine) into public/mediapipe and downloads the model once.
// Runs automatically after `npm install` and before `npm run build`. The files are not in git (they are large).
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const src = path.join(root, "node_modules", "@mediapipe", "tasks-vision");
const out = path.join(root, "public", "mediapipe");
const model = path.join(out, "models", "pose_landmarker_full.task");
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task";

mkdirSync(path.join(out, "models"), { recursive: true });
cpSync(path.join(src, "wasm"), path.join(out, "wasm"), { recursive: true });
// The same library as a plain file, for mobile-pose.html (the iPhone app loads that page to find body points).
cpSync(path.join(src, "vision_bundle.mjs"), path.join(out, "vision_bundle.mjs"));
console.log("[mediapipe] runtime copied to public/mediapipe");

if (existsSync(model)) {
  console.log("[mediapipe] model already present");
} else {
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Could not download the pose model (HTTP ${res.status})`);
  writeFileSync(model, Buffer.from(await res.arrayBuffer()));
  console.log("[mediapipe] model downloaded");
}
