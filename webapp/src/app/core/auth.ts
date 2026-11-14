/**
 * Login state for the whole web app.
 *
 * After login the backend gives a token; it is kept in the browser (localStorage) and sent with every call to /api
 * by `authInterceptor`. `user` is a signal: every page that shows the user or the credits updates by itself.
 */
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import type { User } from './types';

const TOKEN_KEY = 'ai-swing-analyzer.token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** The logged-in user, or null. */
  readonly user = signal<User | null>(null);

  token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null; // e.g. storage blocked in a private window
    }
  }

  signIn(token: string, user: User): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // The login then lasts until the page is closed.
    }
    this.user.set(user);
  }

  signOut(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Nothing was stored.
    }
    this.user.set(null);
  }
}

/** Adds "Authorization: Bearer <token>" to our own API calls (never to other sites, like the image storage). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const ours = req.url.startsWith('/api/');
  const request = ours && token ? req.clone({ setHeaders: { Authorization: 'Bearer ' + token } }) : req;
  return next(request).pipe(
    catchError((err: unknown) => {
      // An expired or unknown token: log out, so the pages show "Log in" again.
      if (ours && err instanceof HttpErrorResponse && err.status === 401) auth.signOut();
      return throwError(() => err);
    }),
  );
};

/** Pages behind this need a logged-in user; others are sent to the login page. */
export const loggedInGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.token() ? true : inject(Router).createUrlTree(['/login']);
};
