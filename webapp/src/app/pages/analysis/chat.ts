/** Chat with the AI coach about one analysis. Each message costs 1 credit; the answer appears as it is written. */
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { ApiService } from '../../core/api';
import type { ChatMessage } from '../../core/types';

interface Line {
  role: 'user' | 'assistant';
  content: string;
}

@Component({
  selector: 'app-chat',
  template: `
    <section class="card stack">
      <div class="row between">
        <h2>Ask the coach</h2>
        <span class="muted small">1 credit per message</span>
      </div>
      <div class="messages">
        @for (line of lines(); track $index) {
          <p class="bubble" [class.mine]="line.role === 'user'">{{ line.content }}</p>
        } @empty {
          <p class="muted small">Ask about your swing, a drill, or how to practise.</p>
        }
      </div>
      @if (error(); as message) {
        <p class="notice notice-error">{{ message }}</p>
      }
      <form class="row" (submit)="send($event)">
        <input class="input grow" maxlength="2000" placeholder="How do I stop standing up at impact?" [value]="text()" (input)="text.set(value($event))" [disabled]="busy()" />
        <button class="btn btn-primary" type="submit" [disabled]="busy() || !text().trim()">Send</button>
      </form>
    </section>
  `,
  styles: `
    h2 {
      font-size: 1.25rem;
    }
    .between {
      justify-content: space-between;
    }
    .messages {
      display: grid;
      gap: 0.6rem;
    }
    .bubble {
      max-width: 85%;
      border-radius: 16px;
      background: var(--raised);
      padding: 0.6rem 0.9rem;
      white-space: pre-wrap;
      font-size: 0.9rem;
    }
    .bubble.mine {
      justify-self: end;
      background: var(--lime);
      color: var(--on-lime);
    }
    .grow {
      flex: 1;
      min-width: 12rem;
    }
  `,
})
export class Chat implements OnInit {
  private readonly api = inject(ApiService);

  readonly analysisId = input.required<string>();
  readonly initialMessages = input<ChatMessage[]>([]);
  /** Tells the page to refresh the credit count after a message. */
  readonly creditsChanged = output<void>();

  protected readonly lines = signal<Line[]>([]);
  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.lines.set(this.initialMessages().map((m) => ({ role: m.role, content: m.content })));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    const question = this.text().trim();
    if (!question) return;
    this.busy.set(true);
    this.error.set(null);
    this.text.set('');
    this.lines.update((l) => [...l, { role: 'user', content: question }, { role: 'assistant', content: '' }]);
    try {
      await this.api.chat(this.analysisId(), question, (piece) => {
        // Add each new piece of the answer to the last bubble.
        this.lines.update((l) => {
          const copy = [...l];
          const last = copy[copy.length - 1]!;
          copy[copy.length - 1] = { ...last, content: last.content + piece };
          return copy;
        });
      });
    } catch (err) {
      this.lines.update((l) => l.slice(0, -2));
      this.text.set(question);
      this.error.set(err instanceof Error ? err.message : 'The message could not be sent.');
    } finally {
      this.busy.set(false);
      this.creditsChanged.emit();
    }
  }
}
