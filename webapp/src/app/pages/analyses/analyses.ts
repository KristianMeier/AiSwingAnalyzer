/** "My analyses": every analysis of the logged-in golfer, newest first. */
import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api';
import type { AnalysisSummary } from '../../core/types';

@Component({
  selector: 'app-analyses-page',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="page narrow stack">
      <h1>My analyses</h1>
      @if (error(); as message) {
        <p class="notice notice-error">{{ message }}</p>
      } @else if (analyses() === null) {
        <p class="muted">Loading…</p>
      } @else if (analyses()!.length === 0) {
        <div class="card">
          <p>No analyses yet. <a routerLink="/">Analyse your first swing</a>.</p>
        </div>
      } @else {
        <ul class="card list">
          @for (a of analyses(); track a.id) {
            <li>
              <a [routerLink]="['/analyses', a.id]">
                <span>
                  <strong>{{ a.kind === 'paid' ? 'Full analysis' : 'Free analysis' }}</strong>
                  <span class="muted small">{{ a.createdAt | date: 'medium' }} · {{ a.status }}</span>
                </span>
                <span class="num score">{{ a.score ?? '–' }}</span>
              </a>
            </li>
          }
        </ul>
        <p class="muted small">Accounts that have used or bought credits keep all their analyses; free accounts keep the latest.</p>
      }
    </div>
  `,
  styles: `
    h1 {
      font-size: 1.75rem;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    li a {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1rem 1.5rem;
      color: var(--text);
      text-decoration: none;
    }
    li a:hover {
      background: var(--raised);
    }
    li a > span:first-child {
      display: grid;
    }
    .score {
      font-size: 1.4rem;
      font-weight: 600;
      color: var(--lime);
    }
  `,
})
export class AnalysesPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly analyses = signal<AnalysisSummary[] | null>(null);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.analyses.set((await this.api.listAnalyses()).analyses);
    } catch (err) {
      this.error.set(errorMessage(err));
    }
  }
}
