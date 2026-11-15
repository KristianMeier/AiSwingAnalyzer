/** The result of one analysis: the verdict, the one thing to fix, you next to the tour pro, a plan, and the chat. */
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { REFERENCE_RANGES_DISCLAIMER } from '@ai-swing/swing-core';
import { ApiService, errorMessage } from '../../core/api';
import { AuthService } from '../../core/auth';
import type { AnalysisView, KeyFrameImage, ScoreItem } from '../../core/types';
import { Chat } from './chat';

const SEVERITY: Record<number, { label: string; className: string }> = {
  3: { label: 'Big one', className: 'sev-major' },
  2: { label: 'Worth fixing', className: 'sev-moderate' },
  1: { label: 'Small thing', className: 'sev-minor' },
};

/** Pairs of the 33 body points that are joined by a line in the skeleton drawing. */
const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];
const RING = 2 * Math.PI * 52;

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
  /** Which of the four positions is shown, and whether the body lines are drawn on top of the photo. */
  protected readonly positionIdx = signal(0);
  protected readonly showSkeleton = signal(true);
  protected readonly ring = RING;
  protected readonly measured = computed(() => (this.view()?.breakdown ?? []).filter((b) => b.value !== null));
  protected readonly canChat = computed(() => {
    const v = this.view();
    return !!v && v.status === 'complete' && ((this.auth.user()?.credits ?? 0) > 0 || v.messages.length > 0);
  });
  protected readonly frame = computed<KeyFrameImage | null>(() => {
    const frames = this.view()?.keyFrames ?? [];
    return frames[this.positionIdx()] ?? frames[0] ?? null;
  });
  protected readonly bones = computed(() => {
    const points = this.frame()?.skeleton;
    if (!points || points.length < 33) return [];
    return BONES.filter(([a, b]) => (points[a]?.[2] ?? 0) > 0.4 && (points[b]?.[2] ?? 0) > 0.4).map(([a, b]) => ({
      x1: points[a]![0]! * 300,
      y1: points[a]![1]! * 400,
      x2: points[b]![0]! * 300,
      y2: points[b]![1]! * 400,
    }));
  });
  protected readonly joints = computed(() => {
    const points = this.frame()?.skeleton;
    if (!points || points.length < 33) return [];
    return [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
      .filter((i) => (points[i]?.[2] ?? 0) > 0.4)
      .map((i) => ({ x: points[i]![0]! * 300, y: points[i]![1]! * 400 }));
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

  /** Style that shows only the golfer's box of the photo, zoomed into a 3:4 frame. */
  protected cropStyle(frame: KeyFrameImage): Record<string, string> {
    const c = frame.crop;
    return {
      width: `${100 / c.w}%`,
      height: `${100 / c.h}%`,
      left: `${(-c.x / c.w) * 100}%`,
      top: `${(-c.y / c.h) * 100}%`,
    };
  }

  /** How much of the score ring stays empty. */
  protected ringOffset(score: number | null): number {
    return RING * (1 - Math.max(0, Math.min(100, score ?? 0)) / 100);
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
