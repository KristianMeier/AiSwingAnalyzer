import { REFERENCE_RANGES, type ReferenceRange, type ScoredMetric } from "./reference-ranges";

export interface ScoreItem {
  metric: ScoredMetric;
  label: string;
  /** null = not measurable from this camera angle; left out of the score and the checks. */
  value: number | null;
  unit: string;
  ideal: [number, number];
  /** 0 = inside the ideal range, 1 = at or beyond the tolerance. null when not measured. */
  penalty: number | null;
  /** A rough 2D estimate from this angle: half weight, shown as "check" rather than a fault. */
  lowConfidence: boolean;
}

export interface ScoreBreakdown {
  score: number;
  /** "X of Y checks in range": the headline shown instead of a bare score. */
  checks: { inRange: number; measured: number };
  items: ScoreItem[];
}

export type MetricValues = Partial<Record<ScoredMetric, number | null>> & { lowConfidence?: string[] };

/** How far a value lies outside [min, max]; 0 when inside. */
export function deviation(value: number, [min, max]: [number, number]): number {
  if (value < min) return min - value;
  if (value > max) return value - max;
  return 0;
}

export function penaltyFor(value: number, range: ReferenceRange): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, deviation(value, range.ideal) / range.tolerance);
}

/**
 * Deterministic score: 100 minus the weighted average penalty of the metrics
 * that could be measured. Low-confidence metrics count half. Claude never
 * calculates the score.
 */
export function calculateScore(
  metrics: MetricValues,
  ranges: Record<ScoredMetric, ReferenceRange> = REFERENCE_RANGES,
): ScoreBreakdown {
  const low = new Set(metrics.lowConfidence ?? []);
  let weighted = 0;
  let totalWeight = 0;
  let inRange = 0;
  let measured = 0;
  const items: ScoreItem[] = [];
  for (const metric of Object.keys(ranges) as ScoredMetric[]) {
    const range = ranges[metric];
    const value = metrics[metric] ?? null;
    const lowConfidence = low.has(metric);
    let penalty: number | null = null;
    if (value !== null) {
      penalty = penaltyFor(value, range);
      const weight = range.weight * (lowConfidence ? 0.5 : 1);
      weighted += penalty * weight;
      totalWeight += weight;
      measured += 1;
      if (penalty === 0) inRange += 1;
    }
    items.push({
      metric,
      label: range.label,
      value,
      unit: range.unit,
      ideal: range.ideal,
      penalty: penalty === null ? null : Math.round(penalty * 100) / 100,
      lowConfidence,
    });
  }
  const score = totalWeight === 0 ? 0 : Math.round(100 * (1 - weighted / totalWeight));
  return { score: Math.max(0, Math.min(100, score)), checks: { inRange, measured }, items };
}

/** Status label for a measured item, shared by the web page and the iPhone app. */
export function statusLabel(item: ScoreItem): { text: string; tone: "good" | "close" | "bad" | "muted" } {
  if (item.penalty === null) return { text: "Not measurable", tone: "muted" };
  if (item.penalty === 0) return { text: "In range", tone: "good" };
  if (item.lowConfidence) return { text: "Check (estimate)", tone: "close" };
  if (item.penalty < 0.5) return { text: "Close", tone: "close" };
  return { text: "Work on it", tone: "bad" };
}

/** Formats a value with its unit, e.g. "12.5°" or "-4 % of torso". */
export function formatMetric(value: number, unit: string): string {
  return unit === "°" ? `${value}°` : `${value} ${unit}`;
}
