/** The shapes of the backend's answers (see backend/app/api/). */

export interface User {
  id: string;
  email: string;
  credits: number;
  /** Someone trying the app without an account. */
  isGuest: boolean;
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
  /** The box around the golfer, as fractions of the image (0..1). */
  crop: { x: number; y: number; w: number; h: number };
  /** The 33 body points as [x, y, visibility], inside the crop box (0..1 across the box). */
  skeleton: number[][] | null;
}

export interface Drill {
  name: string;
  youtube_query: string;
  youtube_url: string;
}

export interface Strength {
  title: string;
  detail: string;
}

export interface PriorityFix {
  title: string;
  what_is_happening: string;
  why_it_matters: string;
  steps: string[];
  how_it_should_feel: string;
  drill: Drill | null;
}

export interface Tip {
  title: string;
  severity: number;
  why: string;
  how_to_fix: string;
  drill: Drill | null;
}

export interface PracticeStep {
  title: string;
  instruction: string;
}

export interface Tempo {
  ratio: number;
  backswingS: number;
  downswingS: number;
  proRatio: number;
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
  tempo: Tempo | null;
  result: {
    headline: string | null;
    summary: string;
    strengths: Strength[];
    priorityFix: PriorityFix | null;
    tips: Tip[];
    practicePlan: PracticeStep[];
  } | null;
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
