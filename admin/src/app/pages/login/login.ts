import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({ selector: 'app-login', imports: [ReactiveFormsModule], templateUrl: './login.html', styleUrl: './login.css' })
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  busy = signal(false);
  error = signal('');
  lockoutSeconds = signal(0);
  lockoutMessage = signal('');
  lockoutCountdown = signal('');
  form = this.fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });

  constructor() {
    interval(1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const remaining = this.lockoutSeconds();
      if (remaining <= 0) return;
      const next = remaining - 1;
      this.lockoutSeconds.set(next);
      this.lockoutCountdown.set(this.formatCountdown(next));
      if (next === 0) {
        this.error.set('');
        this.lockoutMessage.set('');
        this.lockoutCountdown.set('');
      }
    });
  }

  submit() {
    if (this.form.invalid) return;
    this.busy.set(true); this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: r => this.router.navigate([
  r.requiresEmailVerification
    ? '/email-verification'
    : r.requiresTwoFactorSetup
      ? '/two-factor-setup'
      : r.requiresTwoFactor
        ? '/two-factor'
        : r.requiresPasswordChange
          ? '/change-password'
          : '/'
]),
      error: e => {
        this.busy.set(false);
        if (e.status === 423) {
          const retryAfter = Number(e.error?.retryAfterSeconds ?? e.headers?.get('Retry-After'));
          const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 15 * 60;
          this.lockoutSeconds.set(seconds);
          this.lockoutMessage.set('Account locked. Try again in');
          this.lockoutCountdown.set(this.formatCountdown(seconds));
          this.error.set('');
          return;
        }
        this.error.set(e.status === 401
            ? 'Email or password is wrong.'
            : e.status === 403
              ? 'The server blocked this sign-in request. Check the admin request header and CORS settings.'
              : e.status === 503
                ? 'The verification email could not be sent. Check the backend email provider settings and logs.'
                : e.status === 0
                  ? 'Unable to connect to the sign-in service. Check the backend URL, that the backend is running, and its CORS settings.'
                  : e.status >= 500
                    ? `The sign-in service returned an error (${e.status}). Check the backend logs.`
                    : `Sign-in failed with an unexpected response (${e.status}).`);
      },
    });
  }

  private formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }
}
