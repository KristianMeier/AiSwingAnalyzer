/** The account: credits, buying more, and deleting the account. */
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CREDITS_PER_PURCHASE, PREMIUM_PRICE } from '@ai-swing/swing-core';
import { ApiService, errorMessage } from '../../core/api';
import { AuthService } from '../../core/auth';

@Component({
  selector: 'app-account-page',
  template: `
    <div class="page narrow stack">
      <h1>Account</h1>

      @if (purchase() === 'success') {
        <p class="notice notice-ok">Payment received. Your credits appear as soon as Stripe confirms the payment (usually a few seconds).</p>
      } @else if (purchase() === 'cancelled') {
        <p class="notice notice-error">The payment was cancelled. Nothing was charged.</p>
      }

      <section class="card stack">
        <p class="muted small">Signed in as <strong>{{ auth.user()?.email }}</strong></p>
        <p><span class="num big">{{ auth.user()?.credits ?? 0 }}</span> <span class="muted">credits</span></p>
        <p class="muted small">1 credit = 1 full analysis or 1 chat message.</p>
      </section>

      <section class="card stack">
        <h2>Get more credits</h2>
        <p class="muted">{{ price }}, one-time, for {{ perPurchase }} credits. You pay on Stripe's secure payment page; we never see your card.</p>
        @if (message(); as text) {
          <p class="notice notice-ok">{{ text }}</p>
        }
        <div><button class="btn btn-primary" type="button" [disabled]="buying()" (click)="buy()">Buy {{ perPurchase }} credits – {{ price }}</button></div>
      </section>

      <section class="card stack danger">
        <h2>Delete account</h2>
        <p class="muted">Permanently deletes your account, all analyses, images and chat messages. This cannot be undone.</p>
        @if (error(); as text) {
          <p class="notice notice-error">{{ text }}</p>
        }
        <div><button class="btn btn-danger" type="button" [disabled]="deleting()" (click)="deleteAccount()">Delete my account</button></div>
      </section>
    </div>
  `,
  styles: `
    h1 {
      font-size: 1.75rem;
    }
    h2 {
      font-size: 1.15rem;
    }
    .big {
      font-size: 2.5rem;
      font-weight: 600;
      color: var(--lime);
    }
    .danger {
      border-color: #6d3135;
    }
  `,
})
export class AccountPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  /** "?purchase=success" or "cancelled" after coming back from Stripe. */
  readonly purchase = input<string | undefined>();
  protected readonly price = PREMIUM_PRICE;
  protected readonly perPurchase = CREDITS_PER_PURCHASE;
  protected readonly buying = signal(false);
  protected readonly deleting = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    await this.api.refreshUser();
    // Back from Stripe: the webhook may arrive a few seconds later, so look again a few times.
    if (this.purchase() === 'success') {
      const before = this.auth.user()?.credits ?? 0;
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const user = await this.api.refreshUser();
        if (user && user.credits > before) break;
      }
    }
  }

  protected async buy(): Promise<void> {
    this.buying.set(true);
    this.message.set(null);
    try {
      const outcome = await this.api.buyPremium();
      if (outcome.type === 'redirect') {
        window.location.href = outcome.url; // Stripe's payment page
        return;
      }
      this.message.set(outcome.message);
      await this.api.refreshUser();
    } catch (err) {
      this.message.set(errorMessage(err));
    } finally {
      this.buying.set(false);
    }
  }

  protected async deleteAccount(): Promise<void> {
    if (!confirm('Delete your account and everything in it? This cannot be undone.')) return;
    this.deleting.set(true);
    try {
      await this.api.deleteAccount();
      this.auth.signOut();
      await this.router.navigate(['/']);
    } catch (err) {
      this.error.set(errorMessage(err));
      this.deleting.set(false);
    }
  }
}
