import { Component, inject, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth';
import { LanguageService } from '../../core/services/language';
import { Captcha } from '../../shared/components/captcha/captcha';
import {Error} from '../../shared/components/error/error';
type Step = 'email' | 'code' | 'newPassword';

@Component({
  selector: 'app-forget-pass-page',
  standalone: true,
  imports: [FormsModule, RouterModule, Captcha,Error],
  templateUrl: './forget-pass-page.html',
  styleUrl: './forget-pass-page.css',
})
export class ForgetPassPage {
  @ViewChild(Captcha) captcha?: Captcha;

  auth = inject(AuthService);
  router = inject(Router);
  lang = inject(LanguageService);

  step = signal<Step>('email');
  email = '';
  confirmCode = '';
  newPassword = '';
  confirmNewPassword = '';
  captchaToken = '';
  verificationToken = '';
  error = signal('');
  loading = signal(false);
  success = signal('');

  submitEmail() {
    this.error.set('');
    this.success.set('');

    const cleanEmail = this.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      this.error.set(
        this.lang.isArabic() ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }
    if (!this.captchaToken) {
      this.error.set(this.lang.isArabic() ? 'يرجى إكمال اختبار التحقق.' : 'Please complete the CAPTCHA.');
      return;
    }

    this.sendCode(cleanEmail, true);
  }

  submitCode() {
    this.error.set('');
    if (!this.confirmCode.trim()) {
      this.error.set(
        this.lang.isArabic() ? 'يرجى إدخال رمز التحقق.' : 'Please enter the verification code.'
      );
      return;
    }

    this.loading.set(true);
    this.auth.confirmVerification(this.email, 'passwordReset', this.confirmCode.trim()).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: token => {
        this.verificationToken = token;
        this.success.set('');
        this.step.set('newPassword');
      },
      error: () => this.error.set(this.lang.isArabic() ? 'الرمز غير صحيح أو انتهت صلاحيته.' : 'The code is incorrect or expired.')
    });
  }

  submitNewPassword() {
    this.error.set('');
    if (!this.newPassword || !this.confirmNewPassword) {
      this.error.set(
        this.lang.isArabic() ? 'يرجى ملء كلا الحقلين لكلمة المرور.' : 'Please fill in both password fields.'
      );
      return;
    }
    if (this.newPassword.length < 8) {
      this.error.set(
        this.lang.isArabic() ? 'يجب أن تتكون كلمة المرور من ٨ أحرف على الأقل.' : 'Password must be at least 8 characters.'
      );
      return;
    }
    if (this.newPassword !== this.confirmNewPassword) {
      this.error.set(
        this.lang.isArabic() ? 'كلمات المرور غير متطابقة.' : 'Passwords do not match.'
      );
      return;
    }

    this.loading.set(true);
    this.auth.resetPassword(this.email, this.verificationToken, this.newPassword).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.error.set(this.lang.isArabic() ? 'تعذر تحديث كلمة المرور. ابدأ من جديد.' : 'Could not update the password. Please start again.')
    });
  }

  resendCode() {
    this.error.set('');
    if (!this.captchaToken) {
      this.error.set(this.lang.isArabic() ? 'يرجى إكمال اختبار التحقق أولاً.' : 'Complete the CAPTCHA first.');
      return;
    }
    this.sendCode(this.email, false);
  }

  onCaptchaSolved(token: string) {
    this.captchaToken = token;
    this.error.set('');
  }

  onCaptchaExpired() {
    this.captchaToken = '';
  }

  private sendCode(cleanEmail: string, advance: boolean) {
    this.loading.set(true);
    this.auth.startVerification(cleanEmail, 'passwordReset', this.captchaToken).pipe(
      finalize(() => {
        this.loading.set(false);
        this.captchaToken = '';
        this.captcha?.reset();
      })
    ).subscribe({
      next: () => {
        this.email = cleanEmail;
        this.success.set(
          this.lang.isArabic()
            ? 'إذا كان هناك حساب مرتبط بهذا البريد الإلكتروني فقد تم إرسال رمز التحقق.'
            : 'If an account exists for this email, a verification code has been sent.'
        );
        if (advance) this.step.set('code');
      },
      error: () => this.error.set(this.lang.isArabic() ? 'تعذر إرسال رمز التحقق. حاول مجدداً.' : 'Could not send a verification code. Please try again.')
    });
  }
}