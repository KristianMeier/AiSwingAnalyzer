/** Every page and its address. Each page lives in its own folder under pages/. */
import { Routes } from '@angular/router';
import { loggedInGuard } from './core/auth';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.HomePage) },
  { path: 'login', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage), data: { mode: 'login' } },
  { path: 'register', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage), data: { mode: 'register' } },
  {
    path: 'analyses',
    canActivate: [loggedInGuard],
    loadComponent: () => import('./pages/analyses/analyses').then((m) => m.AnalysesPage),
  },
  {
    path: 'analyses/:id',
    canActivate: [loggedInGuard],
    loadComponent: () => import('./pages/analysis/analysis').then((m) => m.AnalysisPage),
  },
  { path: 'account', canActivate: [loggedInGuard], loadComponent: () => import('./pages/account/account').then((m) => m.AccountPage) },
  { path: 'privacy', loadComponent: () => import('./pages/privacy/privacy').then((m) => m.PrivacyPage) },
  { path: 'support', loadComponent: () => import('./pages/support/support').then((m) => m.SupportPage) },
  { path: '**', redirectTo: '' },
];
