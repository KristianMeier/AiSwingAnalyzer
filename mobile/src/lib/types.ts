import type { ScoreItem } from "@ai-swing/swing-core";
import type { SwingMetrics } from "@ai-swing/swing-core";

/** Shapes returned by the backend's JSON API (see the website's lib/services/analysis-view.ts). */
export interface User {
  id: string;
  email: string;
  credits: number;
}

export interface AuthResponse {
  token: string;
  expiresInDays: number;
  user: User;
}

export interface AnalysisListItem {
  id: string;
  kind: "free" | "paid";
  status: "uploading" | "processing" | "complete" | "failed";
  score: number | null;
  createdAt: string;
}

export interface KeyFrameView {
  idx: number;
  name: "address" | "top" | "impact" | "finish";
  label: string;
  comment: string | null;
  url: string;
  proUrl: string | null;
}

export interface Issue {
  title: string;
  severity: number;
  why: string;
  drill: { name: string; youtube_query: string; youtube_url: string } | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

export interface AnalysisView {
  id: string;
  kind: "free" | "paid";
  status: AnalysisListItem["status"];
  error: string | null;
  handedness: "right" | "left";
  score: number | null;
  breakdown: ScoreItem[];
  checks: { inRange: number; measured: number } | null;
  metrics: SwingMetrics | null;
  model: string | null;
  createdAt: string;
  result: { summary: string; issues: Issue[] } | null;
  keyFrames: KeyFrameView[];
  proName: string | null;
  proValues: Record<string, number | null>;
  messages: ChatMessage[];
}
