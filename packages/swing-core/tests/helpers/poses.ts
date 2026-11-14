import type { FramePose, Landmark } from "../../src/metrics";

export type Pt = { x: number; y: number; v?: number };

/** Builds a 33-landmark array from named pixel points on a 1000x1000 frame. */
export function pose(points: Partial<Record<number, Pt>>): Landmark[] {
  return Array.from({ length: 33 }, (_, i) => {
    const p = points[i] ?? { x: 500, y: 500 };
    return { x: p.x / 1000, y: p.y / 1000, z: 0, visibility: p.v ?? 0.99 };
  });
}

/** Hand height per frame: address (700) -> top (200) -> impact (700) -> finish (150, higher than the top). */
export const WRIST_PATH = [700, 690, 600, 450, 300, 220, 200, 300, 550, 700, 690, 500, 300, 180, 150];
export const TOP_IDX = 6;
export const IMPACT_IDX = 9;

/**
 * Synthetic right-handed swing seen face-on: shoulders 240 px wide, torso
 * 300 px (ratio 0.8). Hips at y=600, shoulders at y=300, ears at y=200.
 */
export function faceOnSwing(
  opts: {
    spineLeanTop?: number;
    headShiftTop?: number;
    bentArmTop?: boolean;
    /** Hips slide away from the target at the top (px). */
    hipSwayTopPx?: number;
    /** Hips move towards the target at impact (px). */
    hipToTargetImpactPx?: number;
    /** Head moves towards the target at impact (px). */
    headToTargetImpactPx?: number;
  } = {},
): FramePose[] {
  // For a right-handed golfer facing the camera, the lead (left) hip is at x=440 and the trail hip at 560,
  // so the target is towards smaller x.
  const TOWARD_TARGET = -1;
  return WRIST_PATH.map((wy, idx) => {
    const atTop = idx === TOP_IDX;
    const atImpact = idx === IMPACT_IDX;
    const lean = atTop ? (opts.spineLeanTop ?? 0) : 0;
    const hip =
      (atTop ? -(opts.hipSwayTopPx ?? 0) * TOWARD_TARGET : 0) + (atImpact ? (opts.hipToTargetImpactPx ?? 0) * TOWARD_TARGET : 0);
    const head = (atTop ? (opts.headShiftTop ?? 0) : 0) + (atImpact ? (opts.headToTargetImpactPx ?? 0) * TOWARD_TARGET : 0);
    const shoulderL = { x: 380 + lean, y: 300 };
    const wrist = { x: 420, y: wy };
    // Straight arm: elbow halfway between lead shoulder and wrist.
    const elbow = atTop && opts.bentArmTop ? { x: 520, y: 330 } : { x: (shoulderL.x + wrist.x) / 2, y: (300 + wy) / 2 };
    return {
      idx,
      width: 1000,
      height: 1000,
      landmarks: pose({
        0: { x: 500 + head, y: 220 },
        7: { x: 470 + head, y: 200 },
        8: { x: 530 + head, y: 200 },
        11: shoulderL,
        12: { x: 620 + lean, y: 300 },
        13: elbow,
        14: { x: 560, y: 450 },
        15: wrist,
        16: { x: 440, y: wy + 10 },
        23: { x: 440 + hip, y: 600 },
        24: { x: 560 + hip, y: 600 },
        25: { x: 430, y: 750 },
        26: { x: 570, y: 750 },
        27: { x: 430, y: 900 },
        28: { x: 570, y: 900 },
      }),
    };
  });
}

/**
 * Synthetic swing filmed down the line: shoulders overlap (ratio ~0.13),
 * the golfer bends forward ~30 degrees and the lead (left) wrist is hidden.
 */
export function downTheLineSwing(opts: { standUpTop?: boolean; standUpImpact?: boolean; hipsToBallImpactPx?: number } = {}): FramePose[] {
  return WRIST_PATH.map((wy, idx) => {
    const atTop = idx === TOP_IDX;
    const atImpact = idx === IMPACT_IDX;
    // Forward bend: shoulders ahead of the hips (towards the ball, +x); standing up moves them back over the hips.
    const sx = (atTop && opts.standUpTop) || (atImpact && opts.standUpImpact) ? 520 : 670;
    const hip = atImpact ? (opts.hipsToBallImpactPx ?? 0) : 0;
    return {
      idx,
      width: 1000,
      height: 1000,
      landmarks: pose({
        0: { x: sx + 40, y: 260 },
        7: { x: sx + 10, y: 240 },
        8: { x: sx + 14, y: 240 },
        11: { x: sx, y: 340, v: 0.9 },
        12: { x: sx + 40, y: 340 },
        13: { x: sx + 20, y: 450, v: 0.2 },
        14: { x: sx + 30, y: 450 },
        15: { x: 640, y: wy, v: 0.2 }, // lead wrist hidden behind the body
        16: { x: 650, y: wy },
        23: { x: 500 + hip, y: 600 },
        24: { x: 520 + hip, y: 600 },
        // Trail leg flexed about 20 degrees
        25: { x: 560, y: 750, v: 0.6 },
        26: { x: 570, y: 750 },
        27: { x: 520, y: 900, v: 0.6 },
        28: { x: 525, y: 900 },
      }),
    };
  });
}
