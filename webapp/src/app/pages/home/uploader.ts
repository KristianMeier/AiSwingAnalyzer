/**
 * "Analyse a swing": pick a video, choose right- or left-handed, and run the analysis (analyse/run-analysis.ts).
 * Shows each step while it runs, and opens the result when it is done.
 */
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_VIDEO_SECONDS, type Handedness } from '@ai-swing/swing-core';
import { NeedsCreditsError, runAnalysis, STEP_TEXT, type Step } from '../../analyse/run-analysis';
import { ApiService, errorMessage } from '../../core/api';
import { AuthService } from '../../core/auth';

@Component({
  selector: 'app-uploader',
  imports: [RouterLink],
  template: `
    <section class="card stack">
      <div>
        <h1>Analyse a swing</h1>
        <p class="muted intro">
          Choose a clip of at most {{ maxSeconds }} seconds, filmed <strong>down the line</strong>: from behind you,
          looking along the target line, with your whole body in view. Your swing is compared with a tour pro seen the
          same way. The video stays in your browser; only still images are uploaded.
        </p>
      </div>

      <fieldset class="row" [disabled]="busy()">
        <legend>I play</legend>
        <label><input type="radio" name="hand" [checked]="handedness() === 'right'" (change)="handedness.set('right')" /> Right-handed</label>
        <label><input type="radio" name="hand" [checked]="handedness() === 'left'" (change)="handedness.set('left')" /> Left-handed</label>
      </fieldset>

      @if (busy()) {
        <div class="drop busy" aria-live="polite">
          <strong>{{ stepText() }}</strong>
          @if (progress(); as p) {
            <span class="num muted small">{{ p[0] }} / {{ p[1] }}</span>
          }
        </div>
      } @else if (needsCredits()) {
        <div class="notice notice-error">
          You have no credits left and have used your free analysis.
          <a routerLink="/account">Get more credits</a>
        </div>
      } @else {
        <label class="drop">
          <input class="sr-only" type="file" accept="video/*" (change)="pick($event)" />
          <strong class="pick">Choose a video</strong>
          <span class="muted small">MP4 or MOV, max {{ maxSeconds }} seconds</span>
        </label>
      }

      <p class="muted small">{{ costText() }}</p>
      @if (error(); as message) {
        <p class="notice notice-error" role="alert">{{ message }}</p>
      }
      <p class="muted small">See your results under <a routerLink="/analyses">My analyses</a>.</p>
    </section>
  `,
  styles: `
    h1 {
      font-size: 1.5rem;
    }
    .intro {
      margin-top: 0.5rem;
      font-size: 0.9rem;
    }
    fieldset {
      border: none;
      padding: 0;
      margin: 0;
      font-size: 0.9rem;
    }
    legend {
      margin-bottom: 0.4rem;
      font-weight: 600;
    }
    .drop {
      display: grid;
      gap: 0.25rem;
      justify-items: center;
      border: 2px dashed rgb(140 203 75 / 0.4);
      border-radius: 14px;
      padding: 2rem 1rem;
      text-align: center;
      cursor: pointer;
    }
    .drop:hover {
      background: var(--lime-dim);
    }
    .drop.busy {
      border-color: var(--line);
      cursor: default;
      background: var(--raised);
    }
    .pick {
      color: var(--lime);
    }
  `,
})
export class Uploader {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly maxSeconds = MAX_VIDEO_SECONDS;
  protected readonly handedness = signal<Handedness>('right');
  protected readonly step = signal<Step | null>(null);
  protected readonly progress = signal<[number, number] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly needsCredits = signal(false);
  protected readonly busy = computed(() => this.step() !== null);
  protected readonly stepText = computed(() => {
    const step = this.step();
    return step ? STEP_TEXT[step] : '';
  });
  protected readonly costText = computed(() => {
    const credits = this.auth.user()?.credits ?? 0;
    return credits > 0
      ? `Uses 1 credit for a full analysis of all four positions (${credits} left).`
      : 'Uses your free analysis: the top of your swing compared with the pro.';
  });

  protected async pick(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // so the same file can be picked again
    if (!file) return;
    this.error.set(null);
    try {
      const id = await runAnalysis(this.api, file, this.handedness(), (step, done, total) => {
        this.step.set(step);
        this.progress.set(done !== undefined && total !== undefined ? [done, total] : null);
      });
      await this.api.refreshUser();
      await this.router.navigate(['/analyses', id]);
    } catch (err) {
      if (err instanceof NeedsCreditsError) this.needsCredits.set(true);
      else this.error.set(errorMessage(err));
    } finally {
      this.step.set(null);
      this.progress.set(null);
    }
  }
}
