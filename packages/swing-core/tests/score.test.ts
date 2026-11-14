import { describe, expect, it } from "vitest";
import { calculateScore, deviation, penaltyFor, statusLabel } from "../src/score";
import { REFERENCE_RANGES } from "../src/reference-ranges";

// Five down-the-line style checks in range (weights 1, 1, 2, 2, 3 = 9).
const perfect = {
  spineTiltAddress: 35,
  kneeFlexAddress: 20,
  spineTiltChange: 3,
  headDrift: 5,
  spineTiltChangeImpact: 4,
};

describe("score and checks", () => {
  it("gives 100 and all checks in range when every measurement is inside its range", () => {
    const r = calculateScore(perfect);
    expect(r.score).toBe(100);
    expect(r.checks).toEqual({ inRange: 5, measured: 5 });
  });

  it("gives 0 when every measurement is beyond tolerance", () => {
    const awful = { spineTiltAddress: 90, kneeFlexAddress: 90, spineTiltChange: 60, headDrift: 90, spineTiltChangeImpact: 60 };
    const r = calculateScore(awful);
    expect(r.score).toBe(0);
    expect(r.checks).toEqual({ inRange: 0, measured: 5 });
  });

  it("is a weighted deviation from the reference ranges", () => {
    // spineTiltChange: weight 2 of 9; 7.5° outside a 15° tolerance = penalty 0.5 -> 100 * (1 - 1/9) = 89
    const r = calculateScore({ ...perfect, spineTiltChange: 6 + 7.5 });
    expect(r.score).toBe(89);
    expect(r.items.find((i) => i.metric === "spineTiltChange")?.penalty).toBe(0.5);
    expect(r.checks).toEqual({ inRange: 4, measured: 5 });
  });

  it("is deterministic", () => {
    const m = { ...perfect, headDrift: 38, spineTiltChangeImpact: 12 };
    expect(calculateScore(m)).toEqual(calculateScore(m));
  });

  it("measures deviation on both sides of the range", () => {
    expect(deviation(5, [10, 20])).toBe(5);
    expect(deviation(25, [10, 20])).toBe(5);
    expect(deviation(15, [10, 20])).toBe(0);
    expect(deviation(-42, [-40, 8])).toBe(2);
  });

  it("treats non-finite values as a full penalty", () => {
    expect(penaltyFor(Number.NaN, REFERENCE_RANGES.headDrift)).toBe(1);
  });

  it("leaves unmeasurable metrics out of the score and the checks", () => {
    const partial = { spineTiltChange: 3, headDrift: 30 + 12.5, kneeFlexAddress: null, spineTiltAddress: null };
    // spineTiltChange (2) and headDrift (2, penalty 0.5) count: 100 * (1 - 1/4) = 75
    const r = calculateScore(partial);
    expect(r.score).toBe(75);
    expect(r.checks).toEqual({ inRange: 1, measured: 2 });
    expect(r.items.find((i) => i.metric === "kneeFlexAddress")).toMatchObject({ value: null, penalty: null });
  });

  it("no longer scores the lead arm", () => {
    expect(Object.keys(REFERENCE_RANGES)).not.toContain("leadArmAngleTop");
  });

  it("counts low-confidence estimates half and labels them as a check, not a fault", () => {
    const stoodUp = { spineTiltChange: 3, headDrift: 5, spineTiltChangeImpact: 30 }; // impact penalty 1, weight 3
    const normal = calculateScore(stoodUp);
    const estimated = calculateScore({ ...stoodUp, lowConfidence: ["spineTiltChangeImpact"] });
    expect(normal.score).toBe(57); // 1 - 3/7
    expect(estimated.score).toBe(73); // 1 - 1.5/5.5
    const item = estimated.items.find((i) => i.metric === "spineTiltChangeImpact")!;
    expect(item.lowConfidence).toBe(true);
    expect(statusLabel(item).text).toBe("Check (estimate)");
    expect(statusLabel(normal.items.find((i) => i.metric === "spineTiltChangeImpact")!).text).toBe("Work on it");
  });

  it("scores the impact checks", () => {
    const earlyExtension = { spineTiltChangeImpact: 20, hipTowardBallImpact: 25 };
    const r = calculateScore(earlyExtension);
    expect(r.checks).toEqual({ inRange: 0, measured: 2 });
    expect(r.score).toBeLessThan(40);
  });
});
