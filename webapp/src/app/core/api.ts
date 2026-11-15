/**
 * Every call the web app makes to the backend, in one place. Each method returns a Promise, so pages can simply
 * `await` it. Errors from the backend come as {"error": "..."}; `errorMessage` turns any error into readable text.
 */
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth';
import type { AnalysisSummary, AnalysisView, LoginResponse, PurchaseOutcome, StartedAnalysis, User } from './types';

/** A readable message for any error (the backend's own message when there is one). */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { error?: string } | null;
    if (body && typeof body.error === 'string') return body.error;
    if (err.status === 0) return 'Could not reach the server. Check your connection and try again.';
    return `Something went wrong (HTTP ${err.status}).`;
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export function errorStatus(err: unknown): number | null {
  return err instanceof HttpErrorResponse ? err.status : null;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async login(email: string, password: string): Promise<User> {
    const res = await firstValueFrom(this.http.post<LoginResponse>('/api/auth/login', { email, password }));
    this.auth.signIn(res.token, res.user);
    return res.user;
  }

  async register(email: string, password: string): Promise<User> {
    const res = await firstValueFrom(this.http.post<LoginResponse>('/api/auth/register', { email, password }));
    this.auth.signIn(res.token, res.user);
    return res.user;
  }

  /** Try the app without an account: a guest with one free analysis. */
  async guest(): Promise<User> {
    const res = await firstValueFrom(this.http.post<LoginResponse>('/api/auth/guest', {}));
    this.auth.signIn(res.token, res.user);
    return res.user;
  }

  /** A guest creates an account and keeps their analyses. */
  async upgrade(email: string, password: string): Promise<User> {
    const res = await firstValueFrom(this.http.post<LoginResponse>('/api/auth/upgrade', { email, password }));
    this.auth.signIn(res.token, res.user);
    return res.user;
  }

  /** Re-reads the account (credits change after analyses, chat messages and purchases). */
  async refreshUser(): Promise<User | null> {
    if (!this.auth.token()) {
      this.auth.user.set(null);
      return null;
    }
    try {
      const user = await firstValueFrom(this.http.get<User>('/api/account'));
      this.auth.user.set(user);
      return user;
    } catch {
      return null;
    }
  }

  deleteAccount(): Promise<{ deleted: boolean }> {
    return firstValueFrom(this.http.delete<{ deleted: boolean }>('/api/account'));
  }

  listAnalyses(): Promise<{ analyses: AnalysisSummary[] }> {
    return firstValueFrom(this.http.get<{ analyses: AnalysisSummary[] }>('/api/analyses'));
  }

  getAnalysis(id: string): Promise<AnalysisView> {
    return firstValueFrom(this.http.get<AnalysisView>(`/api/analyses/${id}`));
  }

  startAnalysis(body: object): Promise<StartedAnalysis> {
    return firstValueFrom(this.http.post<StartedAnalysis>('/api/analyses', body));
  }

  /** `poses` = null retries a failed AI step with the measurements already saved. */
  completeAnalysis(id: string, poses: object[] | null): Promise<unknown> {
    return firstValueFrom(this.http.post(`/api/analyses/${id}/complete`, poses ? { poses } : {}));
  }

  buyPremium(): Promise<PurchaseOutcome> {
    return firstValueFrom(this.http.post<PurchaseOutcome>('/api/premium', {}));
  }

  /** Best effort: tells the backend about a failure seen in the browser. Never throws. */
  reportError(stage: string, message: string, status?: number, analysisId?: string): void {
    this.http
      .post('/api/client-log', { stage, message: message.slice(0, 500), status, analysisId })
      .subscribe({ error: () => undefined });
  }

  /**
   * One chat message. The answer arrives piece by piece; `onText` gets each piece as it comes.
   * Uses fetch instead of HttpClient, because fetch can read a response while it is still arriving.
   */
  async chat(id: string, message: string, onText: (piece: string) => void): Promise<void> {
    const res = await fetch(`/api/analyses/${id}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.auth.token() ?? ''}` },
      body: JSON.stringify({ message }),
    });
    if (!res.ok || !res.body) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error ?? `The message could not be sent (HTTP ${res.status}).`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      onText(decoder.decode(value, { stream: true }));
    }
  }
}
