/** The result of one analysis: the checks, you next to the tour pro, the AI's advice, and the chat. */
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { REFERENCE_RANGES_DISCLAIMER } from '@ai-swing/swing-core';
import { ApiService, errorMessage } from '../../core/api';
import { AuthService } from '../../core/auth';
import type { AnalysisView, ScoreItem } from '../../core/types';
import { Chat } from './chat';

const SEVERITY: Record<number, { label: string; className: string }> = {
  3: { label: 'Major', className: 'sev-major' },
  2: { label: 'Moderate', className: 'sev-moderate' },
  1: { label: 'Minor', className: 'sev-minor' },
};

@Component({
  selector: 'app-analysis-page',
  imports: [RouterLink, DatePipe, Chat],
  templateUrl: './analysis.html',
  styleUrl: './analysis.css',
})
export class AnalysisPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  /** The analysis id, from the address /analyses/:id. */
  readonly id = input.required<string>();
  protected readonly view = signal<AnalysisView | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly retrying = signal(false);
  protected readonly disclaimer = REFERENCE_RANGES_DISCLAIMER;
  protected readonly measured = computed(() => (this.view()?.breakdown ?? []).filter((b) => b.value !== null));
  protected readonly canChat = computed(() => {
    const v = this.view();
    return !!v && v.status === 'complete' && ((this.auth.user()?.credits ?? 0) > 0 || v.messages.length > 0);
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  private async load(): Promise<void> {
    try {
      this.view.set(await this.api.getAnalysis(this.id()));
    } catch (err) {
      this.error.set(errorMessage(err));
    }
  }

  /** "Retry": only the AI step runs again; the measurements are kept and no credit is spent. */
  protected async retry(): Promise<void> {
    this.retrying.set(true);
    this.error.set(null);
    try {
      await this.api.completeAnalysis(this.id(), null);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.retrying.set(false);
      await this.load();
    }
  }

  protected severity(level: number) {
    return SEVERITY[level] ?? SEVERITY[1]!;
  }

  /** "27.3°", or "11.5 %" for shares of the torso length. */
  protected format(value: number | null | undefined, unit: string): string {
    if (value === null || value === undefined) return '–';
    return unit === '°' ? `${value}°` : `${value} %`;
  }

  protected range(item: ScoreItem): string {
    return `${item.ideal[0]} to ${item.ideal[1]}${item.unit === '°' ? '°' : ' %'}`;
  }

  protected status(item: ScoreItem): { text: string; tone: string } {
    if (item.penalty === null) return { text: 'Not measurable', tone: 'muted' };
    if (item.penalty === 0) return { text: 'In range', tone: 'good' };
    if (item.lowConfidence) return { text: 'Check (estimate)', tone: 'close' };
    if (item.penalty < 0.5) return { text: 'Close', tone: 'close' };
    return { text: 'Work on it', tone: 'bad' };
  }

  protected onCreditsChanged(): void {
    void this.api.refreshUser();
  }
}
