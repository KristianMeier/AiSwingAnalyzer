/** The frame around every page: header with navigation and credits, the page itself, and the footer. */
import { Component, inject, OnInit } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ApiService } from './core/api';
import { AuthService } from './core/auth';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    // A stored login from an earlier visit: fetch the account (and find out if the token still works).
    void this.api.refreshUser();
  }

  protected logOut(): void {
    if (this.auth.user()?.isGuest && !confirm('Log out? As a guest you cannot get back in, and your analysis will be lost. Create an account first to keep it.')) return;
    this.auth.signOut();
    void this.router.navigate(['/']);
  }
}
