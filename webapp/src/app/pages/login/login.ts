/** Log in, or create an account (the same page; the route says which). */
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { STARTING_CREDITS } from '@ai-swing/swing-core';
import { ApiService, errorMessage } from '../../core/api';
import { AuthService } from '../../core/auth';

@Component({
  selector: 'app-login-page',
  imports: [RouterLink],
  template: `
    <div class="page">
      <form class="card stack box" (submit)="submit($event)">
        <h1>{{ isRegister() ? 'Create your account' : 'Log in' }}</h1>
        @if (isRegister() && auth.user()?.isGuest) {
          <p class="notice notice-ok">Create an account to keep the analyses you made as a guest.</p>
        }
        @if (isRegister()) {
          <p class="muted small">You start with {{ startingCredits }} free credits: {{ startingCredits }} full swing analyses or chat messages.</p>
        }
        <label class="field">
          Email
          <input class="input" type="email" name="email" autocomplete="email" required [value]="email()" (input)="email.set(value($event))" />
        </label>
        <label class="field">
          Password
          <input
            class="input"
            type="password"
            name="password"
            minlength="8"
            required
            [attr.autocomplete]="isRegister() ? 'new-password' : 'current-password'"
            [value]="password()"
            (input)="password.set(value($event))"
          />
          @if (isRegister()) {
            <span class="muted small">At least 8 characters.</span>
          }
        </label>
        @if (error(); as message) {
          <p class="notice notice-error" role="alert">{{ message }}</p>
        }
        <button class="btn btn-primary" type="submit" [disabled]="busy() || !email() || password().length < 8">
          {{ busy() ? 'One moment…' : isRegister() ? 'Create account' : 'Log in' }}
        </button>
        <p class="muted small center">
          @if (isRegister()) {
            Already have an account? <a routerLink="/login">Log in</a>
          } @else {
            No account? <a routerLink="/register">Create one</a>
          }
        </p>
      </form>
    </div>
  `,
  styles: `
    .box {
      max-width: 26rem;
      margin: 1rem auto;
    }
    h1 {
      font-size: 1.5rem;
    }
    .center {
      text-align: center;
    }
  `,
})
export class LoginPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  /** From the route's data: "login" or "register". */
  readonly mode = input<'login' | 'register'>('login');
  protected readonly isRegister = computed(() => this.mode() === 'register');
  protected readonly startingCredits = STARTING_CREDITS;
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.error.set(null);
    try {
      // A guest who creates an account keeps their analyses (same account, new email and password).
      if (this.isRegister() && this.auth.user()?.isGuest) await this.api.upgrade(this.email(), this.password());
      else if (this.isRegister()) await this.api.register(this.email(), this.password());
      else await this.api.login(this.email(), this.password());
      await this.router.navigate(['/']);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
