import { describe, expect, it } from "vitest";
import { angleAt, computeMetrics, DOWN_THE_LINE_ONLY_MESSAGE, findKeyFrames, tiltFromVertical } from "../src/metrics";
import { calculateScore } from "../src/score";
import { downTheLineSwing, faceOnSwing, TOP_IDX } from "./helpers/poses";

describe("geometry", () => {
  it("measures the angle at a vertex", () => {
    expect(angleAt({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })).toBeCloseTo(180);
    expect(angleAt({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(90);
  });

  it("measures tilt from vertical in image coordinates (y grows downwards)", () => {
    expect(tiltFromVertical({ x: 0, y: 100 }, { x: 0, y: 0 })).toBeCloseTo(0);
    expect(tiltFromVertical({ x: 0, y: 100 }, { x: 100, y: 0 })).toBeCloseTo(45);
    expect(tiltFromVertical({ x: 0, y: 100 }, { x: -100, y: 0 })).toBeCloseTo(45);
  });
});

describe("key frames", () => {
  it("finds the top of the backswing even when the finish is higher", () => {
    const k = findKeyFrames(faceOnSwing());
    // Frames 0 and 1 are both still (hands at 700 and 690); address is the last one before the takeaway.
    expect(k).toEqual({ address: 1, top: TOP_IDX, impact: 9, finish: 14 });
  });

  it("takes address as the last still frame before the takeaway, skipping a waggle", () => {
    const frames = downTheLineSwing();
    // Prepend three "waggle" frames with the head elsewhere and shift indices.
    const waggle = [0, 1, 2].map((i) => ({
      ...frames[0]!,
      idx: i,
      landmarks: frames[0]!.landmarks!.map((l, k) => (k === 7 || k === 8 ? { ...l, x: l.x + 0.1 } : l)),
    }));
    const shifted = frames.map((f) => ({ ...f, idx: f.idx + 3 }));
    const k = findKeyFrames([...waggle, ...shifted]);
    expect(k.address).toBe(4); // frame 1 of the swing (hands at 690) is the last still frame
    expect(computeMetrics([...waggle, ...shifted], "right").headDrift).toBe(0);
  });

  it("takes the finish from the last frame with a visible body, even when the hands are hidden", () => {
    const frames = downTheLineSwing();
    const last = frames[frames.length - 1]!;
    const hiddenHands = {
      ...last,
      idx: last.idx + 1,
      landmarks: last.landmarks!.map((l, k) => (k >= 13 && k <= 16 ? { ...l, visibility: 0.1 } : l)),
    };
    const m = computeMetrics([...frames, hiddenHands], "right");
    expect(m.keyFrames.finish).toBe(last.idx + 1);
    expect(m.validFrames).toBe(frames.length); // still not used for measurements
  });

  it("uses the visible trail wrist when the lead wrist is hidden (down the line)", () => {
    const k = findKeyFrames(downTheLineSwing());
    expect(k.top).toBe(TOP_IDX);
  });

  it("rejects a clip without a backswing", () => {
    const still = downTheLineSwing().map((f) => ({ ...f, landmarks: downTheLineSwing()[0]!.landmarks }));
    expect(() => computeMetrics(still, "right")).toThrow(/top of your swing/);
  });
});

describe("computeMetrics: camera angle", () => {
  it("rejects face-on clips: the app only supports down the line", () => {
    expect(() => computeMetrics(faceOnSwing(), "right")).toThrow(DOWN_THE_LINE_ONLY_MESSAGE);
  });

  it("rejects clips where the golfer is not visible", () => {
    const frames = downTheLineSwing().map((f) => ({ ...f, landmarks: null }));
    expect(() => computeMetrics(frames, "right")).toThrow(/not visible/);
  });

  it("detects head movement at the top", () => {
    const frames = downTheLineSwing().map((f) =>
      f.idx === TOP_IDX ? { ...f, landmarks: f.landmarks!.map((l, k) => (k === 7 || k === 8 ? { ...l, x: l.x + 0.06 } : l)) } : f,
    );
    // 60 px of a ~316 px torso
    expect(computeMetrics(frames, "right").headDrift).toBeCloseTo(19, 0);
  });

  it("does not count a moving camera as head movement", () => {
    const frames = downTheLineSwing().map((f) =>
      f.idx === TOP_IDX ? { ...f, landmarks: f.landmarks!.map((l) => ({ ...l, x: l.x + 0.05, y: l.y - 0.03 })) } : f,
    );
    expect(computeMetrics(frames, "right").headDrift).toBe(0);
  });
});

describe("computeMetrics: down the line", () => {
  it("measures forward bend and knee flex, not the hidden lead arm", () => {
    const m = computeMetrics(downTheLineSwing(), "right");
    expect(m.cameraView).toBe("down-the-line");
    expect(m.spineTiltAddress).toBeGreaterThan(25);
    expect(m.spineTiltAddress).toBeLessThan(45);
    expect(m.kneeFlexAddress).toBeGreaterThan(10);
    expect(m.leadArmAngleTop).toBeNull();
    expect(m.spineTiltChange).toBe(0);
  });

  it("measures posture and hip depth at impact", () => {
    const m = computeMetrics(downTheLineSwing(), "right");
    expect(m.spineTiltChangeImpact).toBe(0);
    expect(m.hipTowardBallImpact).toBe(0);
    expect(m.lowConfidence).toEqual([]);
  });

  it("detects early extension: standing up and hips moving towards the ball at impact", () => {
    const m = computeMetrics(downTheLineSwing({ standUpImpact: true, hipsToBallImpactPx: 60 }), "right");
    expect(m.spineTiltChangeImpact).toBeGreaterThan(20);
    // Torso at address is ~316 px, so 60 px towards the ball is ~19 %.
    expect(m.hipTowardBallImpact).toBeGreaterThan(17);
    expect(m.hipTowardBallImpact).toBeLessThan(21);
    expect(calculateScore(m).checks.inRange).toBeLessThan(calculateScore(computeMetrics(downTheLineSwing(), "right")).checks.inRange);
  });

  it("flags standing up out of posture (early extension) at the top", () => {
    const m = computeMetrics(downTheLineSwing({ standUpTop: true }), "right");
    expect(m.spineTiltChange).toBeGreaterThan(20);
    expect(calculateScore(m).score).toBeLessThan(calculateScore(computeMetrics(downTheLineSwing(), "right")).score);
  });
});
