/**
 * Swing measurements derived from MediaPipe Pose landmarks.
 *
 * Shared by the browser (checks a clip before upload) and the server (the
 * authoritative calculation). Pure functions only: no DOM, no Node APIs.
 */

export type Handedness = "right" | "left";
export type CameraView = "face-on" | "down-the-line";

export interface Landmark {
  x: number; // normalised 0..1 (image width)
  y: number; // normalised 0..1 (image height), grows downwards
  z: number;
  visibility: number;
}

export interface FramePose {
  idx: number;
  width: number;
  height: number;
  /** 33 landmarks, or null when no person was found in the frame. */
  landmarks: Landmark[] | null;
}

export interface KeyFrames {
  address: number;
  top: number;
  impact: number;
  finish: number;
}

/**
 * A value is null when it cannot be measured reliably from this camera angle
 * (for example knee flex seen face-on) or the body part was hidden.
 */
export interface SwingMetrics {
  cameraView: CameraView;
  /** Bend of the spine from vertical at address (forward bend when filmed down the line). */
  spineTiltAddress: number | null;
  /** Spine angle at the top of the swing, degrees from vertical. */
  spineTiltTop: number | null;
  /** Change in spine angle from address to the top (degrees). Less is better. */
  spineTiltChange: number | null;
  /** Head movement from address to the top, as % of torso length. */
  headDrift: number | null;
  /** Knee flexion at address (0 = straight leg), degrees. */
  kneeFlexAddress: number | null;
  /** No longer measured (always null): one 2D camera cannot read it reliably. Kept for older analyses. */
  leadArmAngleTop: number | null;
  /** Down the line: change in spine angle from address to impact (early extension), degrees. */
  spineTiltChangeImpact?: number | null;
  /** Down the line: hips moving towards the ball from address to impact, % of torso (+ = towards the ball). */
  hipTowardBallImpact?: number | null;
  /** Face-on: hips sliding away from the target in the backswing, % of torso (+ = away from target). */
  hipSwayTop?: number | null;
  /** Face-on: hips shifted towards the target at impact, % of torso (+ = towards target). */
  leadShiftImpact?: number | null;
  /** Face-on: head moving towards the target from address to impact, % of torso (+ = towards target). */
  headTowardTargetImpact?: number | null;
  /** Metrics that a single 2D camera can only estimate roughly from this angle. */
  lowConfidence?: string[];
  keyFrames: KeyFrames;
  validFrames: number;
}

/** MediaPipe Pose landmark indices (the person's own left/right). */
export const LM = {
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** Lead side = the side facing the target (left side for a right-handed golfer). */
export function leadSide(handedness: Handedness) {
  return handedness === "right"
    ? { shoulder: LM.leftShoulder, elbow: LM.leftElbow, wrist: LM.leftWrist, hip: LM.leftHip, trailHip: LM.rightHip }
    : { shoulder: LM.rightShoulder, elbow: LM.rightElbow, wrist: LM.rightWrist, hip: LM.rightHip, trailHip: LM.leftHip };
}

const MIN_VISIBILITY = 0.5;
/** Shoulder width / torso length at address above this = filmed face-on. */
const FACE_ON_RATIO = 0.45;

interface Point {
  x: number;
  y: number;
}

/** Landmark converted to pixels so angles are correct for non-square frames. */
function px(frame: FramePose, i: number): Point {
  const l = frame.landmarks![i]!;
  return { x: l.x * frame.width, y: l.y * frame.height };
}

function vis(frame: FramePose, ...idx: number[]): number {
  return Math.min(...idx.map((i) => frame.landmarks?.[i]?.visibility ?? 0));
}

function mid(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle ABC at vertex B, in degrees (0..180). */
export function angleAt(a: Point, b: Point, c: Point): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const n = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (n === 0) return 0;
  const cos = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Angle of the line bottom->top from vertical, in degrees (0 = upright). */
export function tiltFromVertical(bottom: Point, top: Point): number {
  const dx = top.x - bottom.x;
  const dy = bottom.y - top.y; // image y grows downwards
  return (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI;
}

/** A frame is usable when the torso and at least one hand are clearly visible. */
function isValid(frame: FramePose): boolean {
  if (!frame.landmarks || frame.landmarks.length < 33) return false;
  const torso = vis(frame, LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip) >= MIN_VISIBILITY;
  const hand = Math.max(vis(frame, LM.leftWrist), vis(frame, LM.rightWrist)) >= MIN_VISIBILITY;
  return torso && hand;
}

const shoulderMid = (f: FramePose) => mid(px(f, LM.leftShoulder), px(f, LM.rightShoulder));
const hipMid = (f: FramePose) => mid(px(f, LM.leftHip), px(f, LM.rightHip));
const torsoLength = (f: FramePose) => dist(hipMid(f), shoulderMid(f)) || 1;
const spineTilt = (f: FramePose) => tiltFromVertical(hipMid(f), shoulderMid(f));

/**
 * Hand height. Both hands hold the grip, so the better-visible wrist is used:
 * from down the line the lead wrist is often hidden behind the body.
 */
function handY(f: FramePose): number {
  const l = f.landmarks!;
  const lv = l[LM.leftWrist]!.visibility;
  const rv = l[LM.rightWrist]!.visibility;
  if (lv >= MIN_VISIBILITY && rv >= MIN_VISIBILITY) return (px(f, LM.leftWrist).y + px(f, LM.rightWrist).y) / 2;
  return px(f, lv >= rv ? LM.leftWrist : LM.rightWrist).y;
}

/**
 * Head position: midpoint of the ears when visible (stable when the head
 * rotates), otherwise the nose.
 */
function headPoint(f: FramePose): Point {
  if (vis(f, LM.leftEar, LM.rightEar) >= MIN_VISIBILITY) return mid(px(f, LM.leftEar), px(f, LM.rightEar));
  if (vis(f, LM.leftEar) >= MIN_VISIBILITY) return px(f, LM.leftEar);
  if (vis(f, LM.rightEar) >= MIN_VISIBILITY) return px(f, LM.rightEar);
  return px(f, LM.nose);
}

/**
 * Head position relative to the hips, so a moving handheld camera does not
 * count as head movement.
 */
function headRelHips(f: FramePose): Point {
  const h = headPoint(f);
  const hips = hipMid(f);
  return { x: h.x - hips.x, y: h.y - hips.y };
}

/**
 * Ground reference: the midpoint of the visible ankles. Feet stay planted until
 * the finish, so movement relative to them is body movement, not camera movement.
 */
function feetPoint(f: FramePose): Point | null {
  const ankles = [LM.leftAnkle, LM.rightAnkle].filter((i) => vis(f, i) >= MIN_VISIBILITY);
  if (ankles.length === 0) return null;
  const pts = ankles.map((i) => px(f, i));
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
}

/** Horizontal movement of a body point relative to the feet between two frames, in pixels. */
function shiftFromFeet(a: FramePose, b: FramePose, point: (f: FramePose) => Point): number | null {
  const fa = feetPoint(a);
  const fb = feetPoint(b);
  if (!fa || !fb) return null;
  return point(b).x - fb.x - (point(a).x - fa.x);
}

export function detectCameraView(address: FramePose): CameraView {
  const shoulderWidth = dist(px(address, LM.leftShoulder), px(address, LM.rightShoulder));
  return shoulderWidth / torsoLength(address) >= FACE_ON_RATIO ? "face-on" : "down-the-line";
}

/**
 * Picks the key frames from the valid frames (sorted by time).
 *
 * Top of the swing = the highest hand position in the backswing. The search
 * ends when the hands have dropped back at least half way towards address
 * height (the downswing), so a high finish is never mistaken for the top.
 */
export function findKeyFrames(valid: FramePose[]): KeyFrames {
  if (valid.length === 0) throw new Error("No frames with a clearly visible golfer");
  const ys = valid.map(handY);
  const addressY = ys[0]!;
  const torso = torsoLength(valid[0]!);

  let topPos = 0;
  for (let i = 1; i < valid.length; i++) {
    if (ys[i]! < ys[topPos]!) topPos = i;
    const rise = addressY - ys[topPos]!;
    const droppedBack = ys[i]! - ys[topPos]!;
    if (rise > 0.3 * torso && droppedBack > 0.5 * rise) break; // downswing reached
  }

  // Address = the last frame before the takeaway: hands still near their lowest
  // point before the top. Skips waggles and set-up movement at the start of the clip.
  let addressPos = 0;
  if (topPos > 0) {
    const lowestBefore = Math.max(...ys.slice(0, topPos));
    for (let i = 0; i < topPos; i++) if (ys[i]! >= lowestBefore - 0.1 * torso) addressPos = i;
  }

  let impactPos = topPos;
  for (let i = topPos + 1; i < valid.length; i++) {
    if (ys[i]! > ys[impactPos]!) impactPos = i;
    else if (ys[i]! < ys[impactPos]! - 0.5 * torso) break; // rising into the finish
  }

  return {
    address: valid[addressPos]!.idx,
    top: valid[topPos]!.idx,
    impact: valid[impactPos]!.idx,
    finish: valid[valid.length - 1]!.idx,
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Knee flex of the better-visible leg (both knees flex about the same at address). */
function kneeFlex(f: FramePose): number | null {
  const legs = [
    [LM.leftHip, LM.leftKnee, LM.leftAnkle],
    [LM.rightHip, LM.rightKnee, LM.rightAnkle],
  ] as const;
  const best = [...legs].sort((a, b) => vis(f, ...b) - vis(f, ...a))[0]!;
  if (vis(f, ...best) < MIN_VISIBILITY) return null;
  return 180 - angleAt(px(f, best[0]), px(f, best[1]), px(f, best[2]));
}

export function computeMetrics(frames: FramePose[], handedness: Handedness): SwingMetrics {
  const sorted = [...frames].sort((a, b) => a.idx - b.idx);
  const valid = sorted.filter(isValid);
  if (valid.length < 3) {
    throw new Error("The golfer is not visible clearly enough. Film the whole body in good light.");
  }
  const keyFrames = findKeyFrames(valid);
  // The finish only needs the body, not the hands (often blurred or hidden behind the head there),
  // so take the last frame where the torso is visible.
  const lastBody = [...sorted]
    .reverse()
    .find((f) => f.idx >= keyFrames.impact && f.landmarks && vis(f, LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip) >= MIN_VISIBILITY);
  if (lastBody) keyFrames.finish = lastBody.idx;
  const byIdx = new Map(valid.map((f) => [f.idx, f]));
  const address = byIdx.get(keyFrames.address)!;
  const top = byIdx.get(keyFrames.top)!;
  if (keyFrames.top === keyFrames.address) {
    throw new Error("Could not find the top of your swing. Make sure the clip shows the whole swing.");
  }

  const impact = byIdx.get(keyFrames.impact)!;
  const cameraView = detectCameraView(address);
  // For now the app only supports down-the-line clips (and compares them with a down-the-line tour pro).
  if (cameraView !== "down-the-line") throw new Error(DOWN_THE_LINE_ONLY_MESSAGE);
  void handedness; // Down the line, every check is the same for left- and right-handed golfers.
  const tiltAddress = spineTilt(address);
  const tiltTop = spineTilt(top);
  const torso = torsoLength(address);
  const pct = (px: number | null) => (px === null ? null : round1((px / torso) * 100));

  // Head movement address -> top, relative to the feet when visible (catches a sway), else the hips.
  const headShift =
    feetPoint(address) && feetPoint(top)
      ? dist(
          { x: headPoint(address).x - feetPoint(address)!.x, y: headPoint(address).y - feetPoint(address)!.y },
          { x: headPoint(top).x - feetPoint(top)!.x, y: headPoint(top).y - feetPoint(top)!.y },
        )
      : dist(headRelHips(address), headRelHips(top));

  const knee = kneeFlex(address);
  // The golfer bends towards the ball, so that is the direction the shoulders lean from the hips.
  const ballDir = Math.sign(shoulderMid(address).x - hipMid(address).x) || 1;
  const hipShift = shiftFromFeet(address, impact, hipMid);

  return {
    cameraView,
    spineTiltAddress: round1(tiltAddress),
    spineTiltTop: round1(tiltTop),
    spineTiltChange: round1(Math.abs(tiltTop - tiltAddress)),
    headDrift: round1((headShift / torso) * 100),
    kneeFlexAddress: knee === null ? null : round1(knee),
    // Not measured: from down the line the lead arm is hidden behind the body.
    leadArmAngleTop: null,
    spineTiltChangeImpact: round1(Math.abs(spineTilt(impact) - tiltAddress)),
    hipTowardBallImpact: hipShift === null ? null : pct(hipShift * ballDir),
    lowConfidence: [],
    keyFrames,
    validFrames: valid.length,
  };
}

export const DOWN_THE_LINE_ONLY_MESSAGE =
  "This clip looks filmed from the front. AI Swing Analyzer currently only works with down-the-line clips: film from behind you, looking down the target line, with your whole body in view.";
