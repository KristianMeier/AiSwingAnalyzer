/**
 * Reading the video and taking still images (frames) from it, in the browser.
 * The video never leaves the browser; only these images are uploaded later.
 */
import { MAX_FRAME_BYTES, MAX_FRAME_EDGE, MAX_VIDEO_SECONDS, VIDEO_TOO_LONG_MESSAGE } from '@ai-swing/swing-core';

export interface Frame {
  /** Where in the clip, in seconds. */
  time: number;
  width: number;
  height: number;
  canvas: HTMLCanvasElement; // for finding the body
  jpeg: Blob; // for uploading
}

/** A problem with the video itself; the message is shown to the user. */
export class VideoError extends Error {}

function waitFor(video: HTMLVideoElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new VideoError('This video could not be read. Try an MP4 or MOV file.'));
    };
    const cleanup = () => {
      video.removeEventListener(event, ok);
      video.removeEventListener('error', fail);
    };
    video.addEventListener(event, ok, { once: true });
    video.addEventListener('error', fail, { once: true });
  });
}

/** Opens the video and checks the 3-second rule (longer videos are refused, there is no trimmer). */
export async function openVideo(file: File): Promise<HTMLVideoElement> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = URL.createObjectURL(file);
  await waitFor(video, 'loadedmetadata');
  if (video.duration === Infinity) {
    // Some recorded WebM files have no length; jumping far ahead makes the browser work it out.
    video.currentTime = 1e9;
    await waitFor(video, 'durationchange').catch(() => undefined);
    video.currentTime = 0;
    await waitFor(video, 'seeked').catch(() => undefined);
  }
  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    throw new VideoError('Could not read the length of this video. Try an MP4 or MOV file.');
  }
  if (video.duration > MAX_VIDEO_SECONDS) throw new VideoError(VIDEO_TOO_LONG_MESSAGE);
  if (video.readyState < 2) await waitFor(video, 'loadeddata');
  return video;
}

export function closeVideo(video: HTMLVideoElement): void {
  URL.revokeObjectURL(video.src);
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make a JPEG image.'))), 'image/jpeg', quality),
  );
}

/** One image at each time, at most 1280 px on the long side, as JPEG under the server's size limit. */
export async function takeFrames(
  video: HTMLVideoElement,
  times: number[],
  onProgress: (done: number, total: number) => void,
): Promise<Frame[]> {
  const scale = Math.min(1, MAX_FRAME_EDGE / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(16, Math.round(video.videoWidth * scale));
  const height = Math.max(16, Math.round(video.videoHeight * scale));
  const frames: Frame[] = [];
  for (const time of times) {
    video.currentTime = Math.min(video.duration - 0.001, Math.max(0, time));
    await waitFor(video, 'seeked');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(video, 0, 0, width, height);
    let jpeg = await toJpeg(canvas, 0.85);
    for (let q = 0.7; jpeg.size > MAX_FRAME_BYTES && q > 0.3; q -= 0.15) jpeg = await toJpeg(canvas, q);
    frames.push({ time, width, height, canvas, jpeg });
    onProgress(frames.length, times.length);
  }
  return frames;
}
