/** The shapes of the backend's answers (see backend/app/api/). */

export interface User {
  id: string;
  email: string;
  credits: number;
}

export interface LoginResponse {
  token: string;
  expiresInDays: number;
  user: User;
}

export interface AnalysisSummary {
  id: string;
  kind: 'free' | 'paid';
  status: 'uploading' | 'processing' | 'complete' | 'failed';
  score: number | null;
  createdAt: string;
}

export interface ScoreItem {
  metric: string;
  label: string;
  value: number | null;
  unit: string;
  ideal: [number, number];
  penalty: number | null;
  lowConfidence: boolean;
}

export interface KeyFrameImage {
  idx: number;
  name: 'address' | 'top' | 'impact' | 'finish';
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
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AnalysisView {
  id: string;
  kind: 'free' | 'paid';
  status: AnalysisSummary['status'];
  error: string | null;
  handedness: 'right' | 'left';
  score: number | null;
  breakdown: ScoreItem[];
  checks: { inRange: number; measured: number } | null;
  model: string | null;
  createdAt: string;
  result: { summary: string; issues: Issue[] } | null;
  keyFrames: KeyFrameImage[];
  proName: string | null;
  proValues: Record<string, number | null>;
  messages: ChatMessage[];
}

export type PurchaseOutcome =
  | { type: 'granted'; creditsAdded: number; balance: number; message: string }
  | { type: 'redirect'; url: string };

export interface StartedAnalysis {
  id: string;
  kind: 'free' | 'paid';
  uploads: { idx: number; url: string }[];
}
