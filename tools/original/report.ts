/**
 * PDF swing report: score, measurements, AI feedback and the key frames with
 * the detected skeleton drawn on top. Pure function (no I/O) so it can be
 * tested and run anywhere; uses pdf-lib, which has no native dependencies.
 */
import {
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  clip,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import type { AnalysisResult, KeyFrameName } from "@/lib/analysis-schema";
import { bySeverity, youtubeSearchUrl } from "@/lib/analysis-schema";
import type { CameraView, Handedness, Landmark } from "@/lib/metrics";
import { LM, leadSide } from "@/lib/metrics";
import { formatMetric, statusLabel, type ScoreItem } from "@/lib/score";
import { REFERENCE_RANGES_DISCLAIMER } from "@/config/reference-ranges";

export interface ReportFrame {
  name: KeyFrameName;
  jpeg: Uint8Array;
  width: number;
  height: number;
  landmarks: Landmark[] | null;
}

export interface ReportInput {
  analysisId: string;
  createdAt: Date;
  kind: "free" | "paid";
  handedness: Handedness;
  cameraView: CameraView;
  model: string | null;
  score: number;
  checks: { inRange: number; measured: number };
  breakdown: ScoreItem[];
  result: AnalysisResult;
  frames: ReportFrame[];
  /** The tour pro the golfer is compared with, position by position. */
  pro?: {
    name: string;
    handedness: Handedness;
    frames: Partial<Record<KeyFrameName, ReportFrame>>;
    breakdown: ScoreItem[];
  } | null;
}

export const A4: [number, number] = [595.28, 841.89];
export const M = 42; // page margin
export const CONTENT_W = A4[0] - 2 * M;
export const GREEN = rgb(0.14, 0.44, 0.23);
export const DARK = rgb(0.09, 0.13, 0.1);
export const GREY = rgb(0.42, 0.42, 0.4);
export const LIGHT = rgb(0.93, 0.93, 0.91);
export const RED = rgb(0.8, 0.2, 0.18);
export const AMBER = rgb(0.95, 0.6, 0.1);
const BODY = rgb(0.2, 0.85, 0.45);
export const WHITE = rgb(1, 1, 1);

const FRAME_TITLES: Record<KeyFrameName, string> = {
  address: "Address",
  top: "Top of swing",
  impact: "Impact",
  finish: "Finish",
};

/** The standard PDF fonts only cover WinAnsi; replace anything else so drawing never throws. */
export function pdfSafe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/−/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF–—•…\n]/g, "");
}

export function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of pdfSafe(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) line = candidate;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

export class Writer {
  page!: PDFPage;
  y = 0;
  pages: PDFPage[] = [];
  constructor(
    public doc: PDFDocument,
    public font: PDFFont,
    public bold: PDFFont,
  ) {
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage(A4);
    this.pages.push(this.page);
    this.y = A4[1] - M;
  }
  ensure(height: number) {
    if (this.y - height < M + 24) this.newPage();
  }
  text(str: string, opts: { size?: number; font?: PDFFont; color?: RGB; x?: number; width?: number; gap?: number } = {}) {
    const size = opts.size ?? 10;
    const font = opts.font ?? this.font;
    const lines = wrap(str, font, size, opts.width ?? CONTENT_W);
    const lh = size * 1.35;
    for (const line of lines) {
      this.ensure(lh);
      this.page.drawText(line, { x: opts.x ?? M, y: this.y - size, size, font, color: opts.color ?? DARK });
      this.y -= lh;
    }
    this.y -= opts.gap ?? 0;
  }
  heading(str: string) {
    this.ensure(40);
    this.y -= 6;
    this.text(str, { size: 14, font: this.bold, color: GREEN, gap: 4 });
  }
}

function addLink(doc: PDFDocument, page: PDFPage, rect: [number, number, number, number], url: string) {
  const annot = doc.context.register(
    doc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: rect,
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
    }),
  );
  const annots = page.node.lookup(PDFName.of("Annots"));
  if (annots) (annots as unknown as { push: (v: unknown) => void }).push(annot);
  else page.node.set(PDFName.of("Annots"), doc.context.obj([annot]));
}

const BONES: [number, number][] = [
  [LM.leftShoulder, LM.rightShoulder],
  [LM.leftShoulder, LM.leftHip],
  [LM.rightShoulder, LM.rightHip],
  [LM.leftHip, LM.rightHip],
  [LM.leftShoulder, LM.leftElbow],
  [LM.leftElbow, LM.leftWrist],
  [LM.rightShoulder, LM.rightElbow],
  [LM.rightElbow, LM.rightWrist],
  [LM.leftHip, LM.leftKnee],
  [LM.leftKnee, LM.leftAnkle],
  [LM.rightHip, LM.rightKnee],
  [LM.rightKnee, LM.rightAnkle],
];

/** Draws the skeleton, lead arm, spine line and head marker over an image box. */
function drawSkeleton(
  page: PDFPage,
  lm: Landmark[],
  box: { x: number; y: number; w: number; h: number },
  handedness: Handedness,
) {
  const visible = (i: number) => (lm[i]?.visibility ?? 0) >= 0.5;
  const at = (i: number) => ({ x: box.x + lm[i]!.x * box.w, y: box.y + (1 - lm[i]!.y) * box.h });
  const mid = (a: number, b: number) => ({ x: (at(a).x + at(b).x) / 2, y: (at(a).y + at(b).y) / 2 });
  const lead = leadSide(handedness);
  const leadArm = new Set([`${lead.shoulder}-${lead.elbow}`, `${lead.elbow}-${lead.wrist}`]);

  for (const [a, b] of BONES) {
    if (!visible(a) || !visible(b)) continue;
    const isLead = leadArm.has(`${a}-${b}`);
    page.drawLine({ start: at(a), end: at(b), thickness: isLead ? 2.6 : 1.8, color: isLead ? AMBER : BODY, opacity: 0.95 });
  }
  for (let i = 11; i <= 28; i++) {
    if (i > 16 && i < 23) continue; // skip hand detail points
    if (visible(i)) page.drawCircle({ ...at(i), size: 2, color: WHITE, borderColor: DARK, borderWidth: 0.5 });
  }

  // Spine line (hips -> shoulders) and a vertical reference from the hips.
  if ([LM.leftHip, LM.rightHip, LM.leftShoulder, LM.rightShoulder].every(visible)) {
    const hips = mid(LM.leftHip, LM.rightHip);
    const shoulders = mid(LM.leftShoulder, LM.rightShoulder);
    const len = Math.hypot(shoulders.x - hips.x, shoulders.y - hips.y);
    page.drawLine({ start: hips, end: { x: hips.x, y: hips.y + len }, thickness: 1, color: WHITE, dashArray: [3, 3], opacity: 0.9 });
    page.drawLine({ start: hips, end: shoulders, thickness: 2.4, color: RED });
  }

  // Head marker: midpoint of the ears, or the nose.
  const head = visible(LM.leftEar) && visible(LM.rightEar) ? mid(LM.leftEar, LM.rightEar) : visible(LM.nose) ? at(LM.nose) : null;
  if (head) page.drawCircle({ ...head, size: Math.max(6, box.w * 0.035), borderColor: AMBER, borderWidth: 1.5, opacity: 0 });
}

/**
 * Where to draw a frame inside a cell. With landmarks, the image is zoomed so
 * the golfer (plus padding for the club) fills the cell; otherwise the whole
 * frame is fitted. Returns the full image rectangle in page coordinates; the
 * caller clips it to the cell.
 */
export function placeFrame(
  frame: { width: number; height: number; landmarks: Landmark[] | null },
  cell: { x: number; y: number; w: number; h: number },
) {
  const W = frame.width;
  const H = frame.height;
  const pts = (frame.landmarks ?? []).filter((l) => l.visibility >= 0.5);
  let crop = { x: 0, y: 0, w: W, h: H };
  if (pts.length >= 6) {
    const xs = pts.map((l) => l.x * W);
    const ys = pts.map((l) => l.y * H);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const bodyH = Math.max(maxY - minY, 1);
    // Generous padding: the club and hands reach well outside the body landmarks.
    let x0 = minX - 0.35 * bodyH, x1 = maxX + 0.35 * bodyH, y0 = minY - 0.35 * bodyH, y1 = maxY + 0.12 * bodyH;
    // Expand to the cell's aspect ratio around the centre.
    const aspect = cell.w / cell.h;
    let cw = x1 - x0, ch = y1 - y0;
    if (cw / ch < aspect) cw = ch * aspect;
    else ch = cw / aspect;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    // Never cut the golfer to keep the cell's aspect: if the frame is too narrow (or short),
    // keep the whole body and let the cell show dark bars instead.
    cw = Math.min(cw, W);
    ch = Math.min(ch, H);
    x0 = Math.min(Math.max(cx - cw / 2, 0), W - cw);
    y0 = Math.min(Math.max(cy - ch / 2, 0), H - ch);
    x1 = x0 + cw;
    y1 = y0 + ch;
    crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const s = Math.min(cell.w / crop.w, cell.h / crop.h);
  // Centre the crop in the cell.
  const offX = cell.x + (cell.w - crop.w * s) / 2;
  const offTop = cell.y + cell.h - (cell.h - crop.h * s) / 2;
  return { x: offX - crop.x * s, y: offTop - (H - crop.y) * s, w: W * s, h: H * s };
}

function statusOf(item: ScoreItem): { text: string; color: RGB } {
  const s = statusLabel(item);
  return { text: s.text, color: { good: GREEN, close: AMBER, bad: RED, muted: GREY }[s.tone] };
}

export async function buildReportPdf(input: ReportInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("SwingAnalyzer.ai swing report");
  doc.setAuthor("SwingAnalyzer.ai");
  doc.setSubject(`Analysis ${input.analysisId}`);
  doc.setCreationDate(input.createdAt);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold);

  // Header band
  w.page.drawRectangle({ x: 0, y: A4[1] - 70, width: A4[0], height: 70, color: GREEN });
  w.page.drawText("SwingAnalyzer.ai", { x: M, y: A4[1] - 40, size: 20, font: bold, color: WHITE });
  w.page.drawText("Swing report", { x: M, y: A4[1] - 58, size: 11, font, color: WHITE });
  w.y = A4[1] - 92;
  const meta = [
    input.createdAt.toISOString().slice(0, 16).replace("T", " ") + " UTC",
    input.kind === "paid" ? "Full analysis" : "Free analysis",
    `${input.handedness}-handed`,
    `camera: ${input.cameraView}`,
    input.model ? `AI: ${input.model}` : null,
  ].filter(Boolean);
  w.text(meta.join("  ·  "), { size: 9, color: GREY, gap: 10 });

  // Checks headline + table of the measured checks side by side
  const top = w.y;
  const { inRange, measured } = input.checks;
  const ratio = measured === 0 ? 0 : inRange / measured;
  const ringColor = ratio >= 0.75 ? GREEN : ratio >= 0.5 ? AMBER : RED;
  w.page.drawCircle({ x: M + 50, y: top - 52, size: 46, borderColor: ringColor, borderWidth: 6 });
  const headline = `${inRange}/${measured}`;
  w.page.drawText(headline, { x: M + 50 - bold.widthOfTextAtSize(headline, 26) / 2, y: top - 58, size: 26, font: bold, color: DARK });
  const sub = "checks in range";
  w.page.drawText(sub, { x: M + 50 - font.widthOfTextAtSize(sub, 7.5) / 2, y: top - 72, size: 7.5, font, color: GREY });
  const scoreText = `Score ${Math.round(input.score)}/100`;
  w.page.drawText(scoreText, { x: M + 50 - font.widthOfTextAtSize(scoreText, 8) / 2, y: top - 112, size: 8, font, color: GREY });

  const tx = M + 120;
  // Columns: Check | You | Tour pro | Reference | Status. The last must fit "Check (estimate)" inside the margin.
  const cols = [tx, tx + 145, tx + 198, tx + 251, tx + 318];
  const short = (v: number, unit: string) => pdfSafe(formatMetric(v, unit).replace(" % of torso", " %"));
  let ty = top - 4;
  for (const [i, h] of ["Check", "You", input.pro ? "Tour pro" : "", "Reference", "Status"].entries()) {
    if (h) w.page.drawText(h, { x: cols[i]!, y: ty - 9, size: 8.5, font: bold, color: GREY });
  }
  ty -= 16;
  for (const item of input.breakdown.filter((b) => b.value !== null)) {
    const st = statusOf(item);
    const proValue = input.pro?.breakdown.find((p) => p.metric === item.metric)?.value;
    w.page.drawLine({ start: { x: tx, y: ty + 4 }, end: { x: A4[0] - M, y: ty + 4 }, thickness: 0.5, color: LIGHT });
    w.page.drawText(pdfSafe(item.label), { x: cols[0]!, y: ty - 8, size: 8.5, font, color: DARK });
    w.page.drawText(short(item.value!, item.unit), { x: cols[1]!, y: ty - 8, size: 8.5, font: bold, color: DARK });
    if (proValue != null) w.page.drawText(short(proValue, item.unit), { x: cols[2]!, y: ty - 8, size: 8.5, font, color: GREEN });
    const ref = `${item.ideal[0]} to ${item.ideal[1]}${item.unit === "°" ? "°" : " %"}`;
    w.page.drawText(pdfSafe(ref), { x: cols[3]!, y: ty - 8, size: 8.5, font, color: GREY });
    w.page.drawText(st.text, { x: cols[4]!, y: ty - 8, size: 8.5, font, color: st.color });
    ty -= 17;
  }
  w.y = Math.min(ty, top - 124) - 8;
  const notMeasurable = input.breakdown.filter((b) => b.value === null).map((b) => b.label.toLowerCase());
  const notes = [
    `Filmed ${input.cameraView}.`,
    notMeasurable.length ? `Not measurable in this clip: ${notMeasurable.join(", ")}.` : "",
    input.pro ? "The tour pro is measured the same way." : "",
    "% = share of torso length.",
    REFERENCE_RANGES_DISCLAIMER,
  ].filter(Boolean);
  w.text(notes.join(" "), { size: 7.5, color: GREY, gap: 6 });

  // AI feedback
  w.heading("AI coach");
  w.text(input.result.summary, { size: 10, gap: 8 });
  const severity = ["", "Minor", "Moderate", "Major"];
  for (const issue of bySeverity(input.result.issues)) {
    w.ensure(60);
    w.text(`${severity[issue.severity] ?? ""}: ${issue.title}`, { size: 10.5, font: bold, color: issue.severity === 3 ? RED : DARK });
    w.text(issue.why, { size: 9.5, x: M + 10, width: CONTENT_W - 10 });
    if (input.kind === "paid") {
      w.text(`Drill: ${issue.drill.name}`, { size: 9.5, font: bold, x: M + 10, width: CONTENT_W - 10 });
      const label = `YouTube: "${issue.drill.youtube_query}"`;
      w.ensure(14);
      const y = w.y;
      w.text(label, { size: 9, color: GREEN, x: M + 10, width: CONTENT_W - 10 });
      addLink(doc, w.page, [M + 10, w.y + 2, M + 10 + Math.min(CONTENT_W, font.widthOfTextAtSize(pdfSafe(label), 9)), y], youtubeSearchUrl(issue.drill.youtube_query));
    }
    w.y -= 8;
  }

  // Key frames with skeleton overlay.
  w.newPage();
  const comments = new Map((input.result.frame_comments ?? []).map((c) => [c.frame, c.comment]));
  if (input.pro) {
    await drawComparison(doc, w, input, input.pro, comments);
  } else {
    await drawKeyFrameGrid(doc, w, input, comments);
  }

  // Footer on every page
  w.pages.forEach((p, i) => {
    const footer = `SwingAnalyzer.ai  ·  guidance, not a replacement for a golf coach  ·  analysis ${input.analysisId.slice(0, 8)}  ·  page ${i + 1} of ${w.pages.length}`;
    p.drawText(pdfSafe(footer), { x: M, y: 22, size: 7, font, color: GREY });
  });

  return doc.save();
}

/** Draws one frame (image + skeleton) zoomed into a cell, with a dark background. */
function drawFrameCell(page: PDFPage, image: PDFImage, frame: ReportFrame, cell: { x: number; y: number; w: number; h: number }, handedness: Handedness) {
  page.drawRectangle({ x: cell.x, y: cell.y, width: cell.w, height: cell.h, color: rgb(0.1, 0.1, 0.1) });
  const box = placeFrame(frame, cell);
  // Clip to the cell so the zoomed image does not spill over.
  page.pushOperators(pushGraphicsState(), rectangle(cell.x, cell.y, cell.w, cell.h), clip(), endPath());
  page.drawImage(image, { x: box.x, y: box.y, width: box.w, height: box.h });
  if (frame.landmarks) drawSkeleton(page, frame.landmarks, box, handedness);
  page.pushOperators(popGraphicsState());
}

const LEGEND = "Green: detected body. Orange: lead arm and head. Red: spine line, compared with the dashed vertical.";

/** One row per position: the tour pro on the left, the golfer on the right, then the differences. */
async function drawComparison(
  doc: PDFDocument,
  w: Writer,
  input: ReportInput,
  pro: NonNullable<ReportInput["pro"]>,
  comments: Map<KeyFrameName, string>,
) {
  const { font, bold } = w;
  w.heading("You vs the tour pro");
  w.text(`${LEGEND} Both swings filmed down the line.`, { size: 8.5, color: GREY, gap: 6 });
  const gap = 16;
  const cellW = (CONTENT_W - gap) / 2;
  // Sized so two positions with differences of up to ~6 lines fit on one A4 page.
  const imgH = 195;

  for (const frame of input.frames) {
    const proFrame = pro.frames[frame.name];
    const lines = wrap(comments.get(frame.name) ?? "", font, 9, CONTENT_W);
    const rowH = 18 + 12 + imgH + 10 + (lines.length ? 14 + lines.length * 12 : 0) + 18;
    w.ensure(rowH);
    const top = w.y;
    w.page.drawText(FRAME_TITLES[frame.name], { x: M, y: top - 12, size: 12, font: bold, color: GREEN });
    const cellTop = top - 18 - 12;
    const cells = [
      { label: "Tour pro", f: proFrame, x: M },
      { label: "You", f: frame, x: M + cellW + gap },
    ];
    for (const c of cells) {
      w.page.drawText(pdfSafe(c.label), { x: c.x, y: cellTop + 3, size: 9, font: bold, color: DARK });
      const cell = { x: c.x, y: cellTop - imgH, w: cellW, h: imgH };
      if (c.f) drawFrameCell(w.page, await doc.embedJpg(c.f.jpeg), c.f, cell, c === cells[0] ? pro.handedness : input.handedness);
      else w.page.drawRectangle({ x: cell.x, y: cell.y, width: cell.w, height: cell.h, color: LIGHT });
    }
    let y = cellTop - imgH - 10;
    if (lines.length) {
      w.page.drawText("Differences between the tour pro and you", { x: M, y: y - 9, size: 9.5, font: bold, color: DARK });
      y -= 14;
      for (const line of lines) {
        w.page.drawText(line, { x: M, y: y - 9, size: 9, font, color: DARK });
        y -= 12;
      }
    }
    w.y = top - rowH;
  }
}

/** Fallback without a tour-pro reference: the golfer's key frames, two per row. */
async function drawKeyFrameGrid(doc: PDFDocument, w: Writer, input: ReportInput, comments: Map<KeyFrameName, string>) {
  const { font, bold } = w;
  w.heading("Key frames");
  w.text(LEGEND, { size: 8.5, color: GREY, gap: 6 });
  const gap = 16;
  const cellW = (CONTENT_W - gap) / 2;
  // Sized so two rows with comments of up to ~5 lines fit on one A4 page.
  const maxImgH = input.frames.length > 2 ? 244 : 420;
  const images = await Promise.all(input.frames.map((f) => doc.embedJpg(f.jpeg)));

  for (let i = 0; i < input.frames.length; i += 2) {
    const row = input.frames.slice(i, i + 2);
    const rowImages: PDFImage[] = images.slice(i, i + 2);
    const commentLines = row.map((f) => wrap(comments.get(f.name) ?? "", font, 8.5, cellW));
    const rowH = maxImgH + 22 + Math.max(...commentLines.map((l) => l.length)) * 11.5 + 14;
    w.ensure(rowH);
    const rowTop = w.y;
    row.forEach((frame, j) => {
      // A lone frame (free report) is centred.
      const x0 = row.length === 1 ? M + (CONTENT_W - cellW) / 2 : M + j * (cellW + gap);
      w.page.drawText(FRAME_TITLES[frame.name], { x: x0, y: rowTop - 11, size: 10.5, font: bold, color: DARK });
      drawFrameCell(w.page, rowImages[j]!, frame, { x: x0, y: rowTop - 18 - maxImgH, w: cellW, h: maxImgH }, input.handedness);
      let cy = rowTop - 18 - maxImgH - 6;
      for (const line of commentLines[j]!) {
        w.page.drawText(line, { x: x0, y: cy - 8.5, size: 8.5, font, color: DARK });
        cy -= 11.5;
      }
    });
    w.y = rowTop - rowH;
  }
}
