/**
 * One analysis, from the chosen video to the finished result (steps 1-12 in docs/HOW-IT-WORKS.md):
 *
 *   read the video → take 20 images → find the body → measure (find top and impact)
 *   → take up to 10 more images in the downswing → find the body → measure again (rejects bad clips before any
 *   credit is spent) → start the analysis → upload the images → ask the backend to finish (it measures again and
 *   asks Claude).
 *
 * `onStep` reports progress for the screen. Returns the analysis id.
 */
import { baseTimes, computeMetrics, downswingTimes, type FramePose, type Handedness, type Landmark } from '@ai-swing/swing-core';
import { ApiService, errorMessage, errorStatus } from '../core/api';
import { closeVideo, type Frame, openVideo, takeFrames } from './frames';
import { findBody } from './pose';

export type Step = 'reading' | 'frames' | 'pose' | 'upload' | 'analyse';

export const STEP_TEXT: Record<Step, string> = {
  reading: 'Reading the video…',
  frames: 'Taking images from the video…',
  pose: 'Finding your body in each image…',
  upload: 'Uploading the images…',
  analyse: 'The AI coach is comparing you with the tour pro…',
};

/** Thrown when the user has no credits and has used the free analysis. */
export class NeedsCreditsError extends Error {}

type OnStep = (step: Step, done?: number, total?: number) => void;

async function findAll(frames: Frame[], onStep: OnStep): Promise<(Landmark[] | null)[]> {
  const found: (Landmark[] | null)[] = [];
  for (const frame of frames) {
    found.push(await findBody(frame.canvas));
    onStep('pose', found.length, frames.length);
  }
  return found;
}

function asPoses(frames: Frame[], bodies: (Landmark[] | null)[]): FramePose[] {
  return frames.map((f, idx) => ({ idx, width: f.width, height: f.height, landmarks: bodies[idx] ?? null }));
}

export async function runAnalysis(api: ApiService, file: File, handedness: Handedness, onStep: OnStep): Promise<string> {
  onStep('reading');
  const video = await openVideo(file);
  let frames: Frame[];
  let bodies: (Landmark[] | null)[];
  try {
    // Pass 1: images spread evenly over the clip, to find the top of the swing and impact.
    const first = await takeFrames(video, baseTimes(video.duration), (d, t) => onStep('frames', d, t));
    const firstBodies = await findAll(first, onStep);
    // Measuring now stops a clip filmed from the front (or with the body hidden) before anything is spent.
    const keys = computeMetrics(asPoses(first, firstBodies), handedness).keyFrames;

    // Pass 2: the rest of the 30 images where the swing is fastest, between the top and just after impact.
    const extraTimes = downswingTimes(first.map((f) => f.time), keys.top, keys.impact);
    const extra = await takeFrames(video, extraTimes, (d, t) => onStep('frames', d, t));
    const extraBodies = await findAll(extra, onStep);

    // All images in time order.
    const all = [...first.map((f, i) => ({ f, b: firstBodies[i] ?? null })), ...extra.map((f, i) => ({ f, b: extraBodies[i] ?? null }))];
    all.sort((a, b) => a.f.time - b.f.time);
    frames = all.map((x) => x.f);
    bodies = all.map((x) => x.b);
    computeMetrics(asPoses(frames, bodies), handedness);
  } finally {
    closeVideo(video);
  }

  // Start the analysis: the backend checks the credits and gives one upload link per image.
  onStep('upload');
  let started;
  try {
    started = await api.startAnalysis({
      mode: 'auto',
      handedness,
      clipName: file.name.slice(0, 120),
      frames: frames.map((f) => ({ width: f.width, height: f.height, timeMs: Math.round(f.time * 1000) })),
    });
  } catch (err) {
    if (errorStatus(err) === 402) throw new NeedsCreditsError(errorMessage(err));
    api.reportError('create', errorMessage(err), errorStatus(err) ?? undefined);
    throw new Error(errorMessage(err));
  }

  // Upload straight to storage, four at a time.
  let uploaded = 0;
  const queue = [...started.uploads];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const frame = frames[next.idx];
      if (!frame) continue;
      const res = await fetch(next.url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: frame.jpeg });
      if (!res.ok) {
        api.reportError('upload', `Upload of image ${next.idx + 1} failed`, res.status, started.id);
        throw new Error(`Upload of image ${next.idx + 1} failed (HTTP ${res.status}). Please try again.`);
      }
      onStep('upload', ++uploaded, started.uploads.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);

  // Finish: the backend measures again and asks Claude. A 502 means only the AI step failed; the result page
  // then shows the measurements and a "Retry" button.
  onStep('analyse');
  try {
    await api.completeAnalysis(started.id, bodies.map((landmarks, idx) => ({ idx, landmarks })));
  } catch (err) {
    if (errorStatus(err) !== 502) {
      api.reportError('analyse', errorMessage(err), errorStatus(err) ?? undefined, started.id);
      throw new Error(errorMessage(err));
    }
  }
  return started.id;
}
