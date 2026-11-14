/**
 * Finding the body in an image with MediaPipe Pose Landmarker (a free Google model that runs in the browser).
 * It returns 33 points (shoulders, hips, knees, wrists, ears…). The model files are served from /mediapipe/,
 * put there by scripts/setup-mediapipe.mjs.
 */
import type { Landmark } from '@ai-swing/swing-core';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';

let loading: Promise<PoseLandmarker> | undefined;

async function create(): Promise<PoseLandmarker> {
  // Loaded only when needed, because the library is large.
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: '/mediapipe/models/pose_landmarker_full.task', delegate },
    runningMode: 'IMAGE' as const,
    numPoses: 1,
  });
  try {
    return await PoseLandmarker.createFromOptions(files, options('GPU')); // fast, on the graphics card
  } catch {
    return await PoseLandmarker.createFromOptions(files, options('CPU')); // works everywhere
  }
}

function landmarker(): Promise<PoseLandmarker> {
  loading ??= create().catch((err: unknown) => {
    loading = undefined; // try again next time
    throw err;
  });
  return loading;
}

/** The 33 body points in one image, or null when nobody is found. */
export async function findBody(canvas: HTMLCanvasElement): Promise<Landmark[] | null> {
  const result = (await landmarker()).detect(canvas);
  const points = result.landmarks[0];
  if (!points || points.length < 33) return null;
  return points.map((p) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility ?? 0 }));
}
