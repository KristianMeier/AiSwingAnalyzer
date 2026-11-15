/** The front page: the introduction for visitors, the upload box for logged-in golfers. */
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CREDITS_PER_PURCHASE, PREMIUM_PRICE, STARTING_CREDITS } from '@ai-swing/swing-core';
import { ApiService, errorMessage } from '../../core/api';
import { AuthService } from '../../core/auth';
import { SwingArc } from '../../shared/swing-arc';
import { Uploader } from './uploader';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, SwingArc, Uploader],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomePage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly startingCredits = STARTING_CREDITS;
  protected readonly price = PREMIUM_PRICE;
  protected readonly perPurchase = CREDITS_PER_PURCHASE;
  protected readonly steps = [
    ['Film down the line', 'Stand behind the golfer, looking along the target line, whole body in view. Up to 3 seconds.'],
    ['Your device does the measuring', 'Your video never leaves your phone or browser. Only still images and body positions are sent.'],
    ['Compare and practise', 'Six checks, the four key positions next to a tour pro, drills, and an AI coach to ask.'],
  ];

  /** Try the app without an account: a guest with one free analysis. */
  protected async tryAsGuest(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.api.guest();
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
