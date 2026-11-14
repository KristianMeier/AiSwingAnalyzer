import { describe, expect, it } from "vitest";
import { baseTimes, BASE_FRAMES, downswingTimes } from "../src/sampling";
import { MAX_FRAMES } from "../src/quota";

describe("frame sampling", () => {
  it("takes about 10 frames per second in the first pass, capped at the base budget", () => {
    expect(baseTimes(1)).toHaveLength(10);
    expect(baseTimes(2.69)).toHaveLength(BASE_FRAMES);
    expect(baseTimes(0.2)).toHaveLength(3);
    const t = baseTimes(2);
    expect(t[0]).toBeCloseTo(0.05);
    expect(t.at(-1)).toBeCloseTo(1.95);
  });

  it("spends the remaining budget between the top and the frame after impact", () => {
    const times = baseTimes(2); // 20 frames, 0.1 s apart
    const extra = downswingTimes(times, 7, 10);
    expect(times.length + extra.length).toBeLessThanOrEqual(MAX_FRAMES);
    expect(extra.length).toBeGreaterThanOrEqual(7);
    for (const t of extra) {
      expect(t).toBeGreaterThan(times[7]!);
      expect(t).toBeLessThan(times[11]!);
      expect(times.every((e) => Math.abs(e - t) > 0.01)).toBe(true);
    }
    // Denser than the first pass: at least 3x the frame rate in the downswing.
    const inWindow = [...times.filter((t) => t >= times[7]! && t <= times[11]!), ...extra].sort();
    expect(inWindow.length / (times[11]! - times[7]!)).toBeGreaterThan(30);
  });

  it("adds nothing when the budget is used or the key frames make no sense", () => {
    const times = baseTimes(2);
    expect(downswingTimes(times, 7, 10, 0)).toEqual([]);
    expect(downswingTimes(times, 10, 7)).toEqual([]);
  });
});
