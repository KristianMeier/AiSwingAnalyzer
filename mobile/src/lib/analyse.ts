/**
 * The analysis pipeline on the phone, mirroring the website's uploader:
 * 1. frames: up to 20 evenly spaced, then the rest of the 30-frame budget in the downswing
 * 2. pose: 33 landmarks per frame (MediaPipe in a hidden WebView)
 * 3. check locally that the clip is usable (down the line, golfer visible) before any credit is used
 * 4. create the analysis, upload the JPEGs straight to storage, then ask the server to finish
 * The video itself never leaves the phone.
 */
import { createVideoPlayer, type VideoPlayer } from "expo-video";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { computeMetrics, type FramePose, type Handedness, type Landmark } from "@ai-swing/swing-core";
import { baseTimes, downswingTimes } from "@ai-swing/swing-core";
import { MAX_FRAME_EDGE, MAX_VIDEO_SECONDS, VIDEO_TOO_LONG_MESSAGE } from "@ai-swing/swing-core";
import { api, ApiError, reportClientError } from "./api";

export type Step = "reading" | "frames" | "pose" | "upload" | "analyse";

interface Frame {
  time: number; // seconds
  uri: string;
  base64: string;
  width: number;
  height: number;
  landmarks: Landmark[] | null;
}

/** A failure in a server step; reported to the diagnostic log. */
export class StepError extends Error {
  constructor(
    public stage: "create" | "upload" | "analyse",
    public status: number,
    message: string,
    public analysisId?: string,
  ) {
    super(message);
  }
}

function waitForDuration(player: VideoPlayer): Promise<number> {
  return new Promise((resolve, reject) => {
    if (player.duration > 0) return resolve(player.duration);
    const timer = setTimeout(() => {
      sub.remove();
      player.duration > 0 ? resolve(player.duration) : reject(new Error("Could not read this video. Try another clip."));
    }, 10_000);
    const sub = player.addListener("sourceLoad", ({ duration }) => {
      clearTimeout(timer);
      sub.remove();
      resolve(duration);
    });
  });
}

/** Grabs frames at the given times (seconds) and saves them as JPEGs, max 1280 px on the long side. */
async function grabFrames(player: VideoPlayer, times: number[]): Promise<Omit<Frame, "landmarks">[]> {
  const thumbs = await player.generateThumbnailsAsync(times, { maxWidth: MAX_FRAME_EDGE, maxHeight: MAX_FRAME_EDGE });
  const out: Omit<Frame, "landmarks">[] = [];
  for (const [i, thumb] of thumbs.entries()) {
    const image = await ImageManipulator.manipulate(thumb).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
    out.push({ time: times[i]!, uri: saved.uri, base64: saved.base64 ?? "", width: saved.width, height: saved.height });
  }
  return out;
}

export async function analyseClip(input: {
  uri: string;
  clipName: string;
  handedness: Handedness;
  detect: (jpegBase64: string) => Promise<Landmark[] | null>;
  onStep: (step: Step, done?: number, total?: number) => void;
}): Promise<string> {
  const { detect, onStep, handedness } = input;
  onStep("reading");
  const player = createVideoPlayer(input.uri);
  let frames: Frame[] = [];
  try {
    const duration = await waitForDuration(player);
    if (duration > MAX_VIDEO_SECONDS + 0.05) throw new Error(VIDEO_TOO_LONG_MESSAGE);

    const withPoses = async (grabbed: Omit<Frame, "landmarks">[]): Promise<Frame[]> => {
      const result: Frame[] = [];
      for (const [i, f] of grabbed.entries()) {
        onStep("pose", i + 1, grabbed.length);
        result.push({ ...f, landmarks: await detect(f.base64) });
      }
      return result;
    };
    const toPoses = (fs: Frame[]): FramePose[] => fs.map((f, idx) => ({ idx, width: f.width, height: f.height, landmarks: f.landmarks }));

    // Pass 1: evenly spaced frames find the top and impact.
    onStep("frames");
    const first = await withPoses(await grabFrames(player, baseTimes(duration)));
    // Throws a friendly message for a bad clip (face-on, golfer not visible) before anything is uploaded.
    const keys = computeMetrics(toPoses(first), handedness).keyFrames;

    // Pass 2: the rest of the frame budget goes to the downswing.
    onStep("frames");
    const extraTimes = downswingTimes(first.map((f) => f.time), keys.top, keys.impact);
    const extra = extraTimes.length ? await withPoses(await grabFrames(player, extraTimes)) : [];
    frames = [...first, ...extra].sort((a, b) => a.time - b.time);
    computeMetrics(toPoses(frames), handedness);
  } finally {
    player.release();
  }

  try {
    onStep("upload");
    let created: { id: string; uploads: { idx: number; url: string }[] };
    try {
      created = await api("/api/analyses", {
        body: {
          mode: "auto",
          handedness,
          clipName: input.clipName.slice(0, 120),
          frames: frames.map((f) => ({ width: f.width, height: f.height, timeMs: Math.round(f.time * 1000) })),
        },
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) throw err; // quota: the screen shows its own "no credits" text
      throw new StepError("create", err instanceof ApiError ? err.status : 0, (err as Error).message);
    }

    // Upload straight to storage with the signed links, four at a time.
    let done = 0;
    const queue = [...created.uploads];
    const worker = async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        const frame = frames[u.idx];
        if (!frame) continue;
        const res = await new File(frame.uri).upload(u.url, { httpMethod: "PUT", headers: { "Content-Type": "image/jpeg" } });
        if (res.status < 200 || res.status >= 300) {
          throw new StepError("upload", res.status, `Upload of image ${u.idx + 1} failed.`, created.id);
        }
        onStep("upload", ++done, created.uploads.length);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);

    onStep("analyse");
    try {
      await api(`/api/analyses/${created.id}/complete`, {
        body: { poses: frames.map((f, idx) => ({ idx, landmarks: f.landmarks })) },
      });
    } catch (err) {
      // 502 = only the AI step failed; the result screen shows the score and a retry button.
      if (!(err instanceof ApiError && err.status === 502)) {
        throw new StepError("analyse", err instanceof ApiError ? err.status : 0, (err as Error).message, created.id);
      }
    }
    return created.id;
  } catch (err) {
    if (err instanceof StepError) {
      void reportClientError({ stage: err.stage, status: err.status, message: err.message, analysisId: err.analysisId });
    }
    throw err;
  } finally {
    for (const f of frames) {
      try {
        new File(f.uri).delete();
      } catch {
        // temporary files; the OS cleans the cache anyway
      }
    }
  }
}
