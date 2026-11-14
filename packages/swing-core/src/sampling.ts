/**
 * Frame sampling plan. The downswing (top -> impact) lasts only ~0.25 s, so
 * evenly spaced frames at ~10 fps catch just 2-3 frames of it and the impact
 * frame can be off by a lot. Plan: a first pass of up to BASE_FRAMES evenly
 * spaced frames, then spend the rest of the MAX_FRAMES budget between the top
 * and just after impact.
 */
import { MAX_FRAMES } from "./quota";

export const BASE_FRAMES = 20;

/** Evenly spaced times for the first pass (about 10 per second, at most BASE_FRAMES). */
export function baseTimes(duration: number): number[] {
  const n = Math.max(3, Math.min(BASE_FRAMES, Math.round(duration * 10)));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * duration) / n);
}

/**
 * Extra times between the top and the frame after impact, spread evenly and
 * never closer than 10 ms to an existing frame. Returns them sorted.
 */
export function downswingTimes(times: number[], topPos: number, impactPos: number, budget = MAX_FRAMES - times.length): number[] {
  if (budget <= 0 || impactPos <= topPos) return [];
  const start = times[topPos]!;
  const end = times[Math.min(impactPos + 1, times.length - 1)]!;
  if (end <= start) return [];
  const step = (end - start) / (budget + 1);
  const out: number[] = [];
  for (let j = 1; j <= budget; j++) {
    const t = start + j * step;
    if (times.every((e) => Math.abs(e - t) > 0.01)) out.push(t);
  }
  return out;
}
