import { API_URL } from "./config";

/** An error answered by the backend, with its HTTP status and the server's message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Set by the auth provider: the bearer token sent with every request. */
export function setApiToken(t: string | null) {
  token = t;
}
export function setOnUnauthorized(fn: (() => void) | null) {
  onUnauthorized = fn;
}
export function authHeader(): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Turns a site-relative path (e.g. /tour-pro/top.jpg) into an absolute URL. */
export function absoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${API_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(absoluteUrl(path), {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers: { Accept: "application/json", ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}), ...authHeader() },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "No connection to AI Swing Analyzer. Check your internet connection.");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // e.g. a platform error page
  }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    const body = (data ?? {}) as { error?: string; code?: string };
    const fallback = res.status === 504 ? "The server took too long. Please try again." : `Request failed (HTTP ${res.status}).`;
    throw new ApiError(res.status, body.error ?? fallback, body.code);
  }
  return data as T;
}

/** Best-effort report of a failure to the server's diagnostic log (npm run logs). */
export async function reportClientError(entry: {
  stage: "frames" | "pose" | "create" | "upload" | "analyse" | "chat" | "report" | "other";
  message: string;
  status?: number;
  analysisId?: string;
  detail?: Record<string, unknown>;
}) {
  try {
    await api("/api/client-log", { body: { ...entry, detail: { app: "mobile", ...entry.detail } } });
  } catch {
    // never let reporting break the app
  }
}
