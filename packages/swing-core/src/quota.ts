/** Pure quota rules: which kind of analysis a user may start. */

export type AnalysisKind = "free" | "paid";
export type RequestedKind = AnalysisKind | "auto";

export type QuotaDecision =
  | { ok: true; kind: AnalysisKind }
  | { ok: false; code: "FREE_USED" | "NO_CREDITS" | "NEEDS_PREMIUM"; message: string };

/** Credits granted per Premium purchase, and its price (one-time; the amount itself is the Stripe price). */
export const CREDITS_PER_PURCHASE = 10;
export const PREMIUM_PRICE = "€1";
/**
 * In-app purchases in the iPhone app (consumable products in App Store Connect, sold through RevenueCat):
 * product id -> credits granted. The price is set in App Store Connect.
 */
export const APPLE_CREDIT_PRODUCTS: Record<string, number> = { credits_10: CREDITS_PER_PURCHASE };
/** Credits every new account starts with. */
export const STARTING_CREDITS = 5;
/** Credits a guest (someone trying the app without an account) gets; creating an account tops it up to STARTING_CREDITS. */
export const GUEST_CREDITS = 1;

export const QUOTA_MESSAGES = {
  FREE_USED: "You have already used your free analysis. Buy Premium to analyse more swings.",
  NO_CREDITS: `You have no credits left. Buy Premium to get ${CREDITS_PER_PURCHASE} more.`,
  NEEDS_PREMIUM: "You have used your free analysis. Buy Premium to analyse more swings.",
} as const;

export function decideKind(input: {
  requested: RequestedKind;
  hasUsedFree: boolean;
  credits: number;
}): QuotaDecision {
  const { requested, hasUsedFree, credits } = input;
  if (requested === "paid") {
    return credits >= 1 ? { ok: true, kind: "paid" } : { ok: false, code: "NO_CREDITS", message: QUOTA_MESSAGES.NO_CREDITS };
  }
  if (requested === "free") {
    return hasUsedFree ? { ok: false, code: "FREE_USED", message: QUOTA_MESSAGES.FREE_USED } : { ok: true, kind: "free" };
  }
  // auto: premium users get the full analysis, everyone else their free one.
  if (credits >= 1) return { ok: true, kind: "paid" };
  if (!hasUsedFree) return { ok: true, kind: "free" };
  return { ok: false, code: "NEEDS_PREMIUM", message: QUOTA_MESSAGES.NEEDS_PREMIUM };
}

/** Hard caps enforced on the server. */
export const MAX_FRAMES = 30;
export const MAX_FRAME_BYTES = 1_500_000;
export const MAX_FRAME_EDGE = 1280;
export const MAX_VIDEO_SECONDS = 3.0;
export const VIDEO_TOO_LONG_MESSAGE = "Videos can be at most 3 seconds long. Please choose a shorter clip.";
