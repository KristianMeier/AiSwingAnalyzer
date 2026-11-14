/**
 * Reference ranges used for the checks and the 0-100 score.
 *
 * IMPORTANT: these are PLACEHOLDERS chosen to be plausible for a typical
 * amateur swing filmed down the line. They are NOT scientifically validated,
 * and the UI says so next to every score. The tour-pro reference swing
 * (public/tour-pro) is a sanity check: it passes every check.
 *
 * For each metric:
 * - ideal:     the range that counts as "in range" (no penalty)
 * - tolerance: how far outside the range (same unit) before the penalty is maxed
 * - weight:    relative importance in the score
 * - phase:     when in the swing it is measured (used for ordering)
 */
export type ScoredMetric =
  | "spineTiltAddress"
  | "kneeFlexAddress"
  | "spineTiltChange"
  | "headDrift"
  | "spineTiltChangeImpact"
  | "hipTowardBallImpact";

export interface ReferenceRange {
  label: string;
  unit: string;
  ideal: [min: number, max: number];
  tolerance: number;
  weight: number;
  phase: "address" | "backswing" | "impact";
  explanation: string;
}

/** Ordered by swing phase: address, backswing, impact. All measured down the line. */
export const REFERENCE_RANGES: Record<ScoredMetric, ReferenceRange> = {
  spineTiltAddress: {
    label: "Spine tilt at address",
    unit: "°",
    ideal: [25, 45],
    tolerance: 20,
    weight: 1,
    phase: "address",
    explanation: "Forward bend from vertical at address.",
  },
  kneeFlexAddress: {
    label: "Knee flex at address",
    unit: "°",
    ideal: [15, 30],
    tolerance: 20,
    weight: 1,
    phase: "address",
    explanation: "How much the knee is bent at address. 0° is a straight leg.",
  },
  spineTiltChange: {
    label: "Posture kept to the top",
    unit: "°",
    ideal: [0, 6],
    tolerance: 15,
    weight: 2,
    phase: "backswing",
    explanation: "Change in spine angle from address to the top. Less is better.",
  },
  headDrift: {
    label: "Head movement to the top",
    unit: "% of torso",
    // Widened from 0-15: a tour reference swing (driver) measured 25-26 %.
    ideal: [0, 30],
    tolerance: 25,
    weight: 2,
    phase: "backswing",
    explanation: "How far the head moves from address to the top, measured against the feet. Some movement is normal.",
  },
  spineTiltChangeImpact: {
    label: "Posture kept to impact",
    unit: "°",
    ideal: [0, 8],
    tolerance: 15,
    weight: 3,
    phase: "impact",
    explanation: "Change in spine angle from address to impact. A big change usually means standing up (early extension).",
  },
  hipTowardBallImpact: {
    label: "Hips towards the ball at impact",
    unit: "% of torso",
    // Only moving towards the ball is a fault; the tour pro's hips moved 23 % away from it.
    ideal: [-40, 8],
    tolerance: 20,
    weight: 3,
    phase: "impact",
    explanation: "How far the hips move towards the ball from address to impact (early extension).",
  },
};

export const REFERENCE_RANGES_DISCLAIMER =
  "The checks compare your measurements with approximate reference ranges. They are not scientifically validated, and a single 2D camera can only estimate angles. Treat them as a rough guide, not a verdict.";
