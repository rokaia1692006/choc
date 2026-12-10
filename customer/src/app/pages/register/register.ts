import { Component, signal, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { CityService } from 'src/app/core/services/city.service';
import { AuthService } from '../../core/services/auth';
import { LanguageService } from '../../core/services/language';
import { LanguagesPipe } from '../../shared/pipes/languages-pipe';
import { Captcha } from '../../shared/components/captcha/captcha';
import { finalize, switchMap } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Error } from 'src/app/shared/components/error/error';
import { NgForm } from '@angular/forms';
import{City} from '@contracts/city';
type RegStep = 'register' | 'email';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, LanguagesPipe, Captcha,Error],
  templateUrl: './register.html',
  styleUrl: './register.css'
})
export class Register {
  @ViewChild(Captcha) captcha?: Captcha;
  private cityservice = inject(CityService);
  cities = signal<City[]>([]);
  lang = inject(LanguageService);
  auth = inject(AuthService);
  router = inject(Router);
  private route = inject(ActivatedRoute);
  
  step = signal<RegStep>('register');
  loading = signal(false);
  error = signal<string | null>(null);
  success = signal<string | null>(null);

  captchaToken = '';
  emailVerificationCode = '';
  form = {
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    apartment: ''
  };

  ngOnInit() {
    this.cityservice.list().subscribe({
      next: c => this.cities.set(c),
      error: () => this.cities.set([])
    });
  }
  submitRegistration(f: NgForm) {
    this.error.set('');
  if (f.invalid || !this.form.address?.trim() || !this.form.city) {
    f.control.markAllAsTouched();
    this.error.set(this.lang.isArabic() ? 'يرجى ملء جميع الحقول المطلوبة.' : 'Please fill in all required fields.');
    return;
  }
    if (this.form.password !== this.form.confirmPassword) {
      this.error.set(this.lang.isArabic() ? 'كلمات المرور غير متطابقة.' : 'Passwords do not match.');
      return;
    }

    if (this.form.password.length < 8) {
      this.error.set(this.lang.isArabic() ? 'يجب أن تتكون كلمة المرور من ٨ أحرف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email.trim())) {
      this.error.set(this.lang.isArabic() ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
      return;
    }

    if (!this.captchaToken) {
      this.error.set(this.lang.isArabic() ? 'يرجى إكمال اختبار التحقق.' : 'Please complete the CAPTCHA.');
      return;
    }

    
const egPhoneRegex = /^(?:\+?20|0)?1[0125]\d{8}$/;
    const cleanPhone = this.form.phone.trim().replace(/\s+/g, ''); 

    if (!egPhoneRegex.test(cleanPhone)) {
      this.error.set(
        this.lang.isArabic() 
          ? 'يرجى إدخال رقم هاتف مصري صحيح (مثال: ٠١٠١٢٣٤٥٦٧٨).' 
          : 'Please enter a valid Egyptian phone number (e.g., 01012345678).'
      );
      return;
    }

    this.loading.set(true);
    this.form.phone = cleanPhone;
    this.auth.startVerification(this.form.email.trim(), 'registration', this.captchaToken).pipe(
      finalize(() => {
        this.loading.set(false);
        this.captchaToken = '';
        this.captcha?.reset();
      })
    ).subscribe({
      next: () => {
        this.captchaToken = '';
        this.step.set('email');
        this.success.set(this.lang.isArabic() ? 'تم وضع رمز التحقق في قائمة الإرسال. تحقق من بريدك الإلكتروني بعد قليل.' : 'Your verification code is queued for delivery. Check your email shortly.');
      },
      error: error => this.error.set(this.verificationError(error, false)),
    });
  }

  submitEmailVerification() {
    this.error.set(null);
    this.success.set(null);
    if (!this.emailVerificationCode.trim()) {
      this.error.set(this.lang.isArabic() ? 'يرجى إدخال رمز التحقق المرسل إلى بريدك الإلكتروني.' : 'Enter the verification code sent to your email.');
      return;
    }

    this.loading.set(true);
    this.auth.confirmVerification(this.form.email.trim(), 'registration', this.emailVerificationCode.trim()).pipe(
      switchMap(verificationToken => this.auth.startRegistration({
        name: this.form.name,
        email: this.form.email.trim(),
        phone: this.form.phone,
        password: this.form.password,
        address: this.form.address,
        city: this.form.city,
        apartment: this.form.apartment
      }, verificationToken))
    ).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        const redirectUrl = this.route.snapshot.queryParamMap.get('redirectUrl');
        this.router.navigate([redirectUrl || '/']);
      },
      error: error => this.error.set(error.status === 401
        ? (this.lang.isArabic() ? 'رمز التحقق غير صحيح أو منتهي الصلاحية. اطلب رمزاً جديداً.' : 'That code is invalid or expired. Request a new code and try again.')
        : error.status === 409
          ? (this.lang.isArabic() ? 'هذا البريد الإلكتروني أو رقم الهاتف مسجل بالفعل. سجّل الدخول بدلاً من ذلك.' : 'This email or phone number is already registered. Please log in instead.')
          : (this.lang.isArabic() ? 'تم تأكيد البريد، لكن تعذر إنشاء الحساب. تحقق من البيانات أو حاول مرة أخرى.' : 'Email verification passed, but the account could not be created. Check your details and try again.')),
    });
  }

  resendEmailVerification() {
    this.error.set(null);
    this.success.set(null);
    if (!this.captchaToken) {
      this.error.set(this.lang.isArabic() ? 'يرجى إكمال اختبار التحقق أولاً.' : 'Complete the CAPTCHA first.');
      return;
    }

    this.loading.set(true);
    this.auth.startVerification(this.form.email.trim(), 'registration', this.captchaToken).pipe(
      finalize(() => {
        this.loading.set(false);
        this.captchaToken = '';
        this.captcha?.reset();
      })
    ).subscribe({
      next: () => {
        this.captchaToken = '';
        this.success.set(this.lang.isArabic() ? 'تم وضع رمز تحقق جديد في قائمة الإرسال. تحقق من بريدك بعد قليل.' : 'A new verification code is queued for delivery. Check your email shortly.');
      },
      error: error => this.error.set(this.verificationError(error, true)),
    });
  }

  private verificationError(error: unknown, isResend: boolean): string {
    const arabic = this.lang.isArabic();
    if (error instanceof HttpErrorResponse && error.status === 409) {
      return arabic
        ? 'هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بدلاً من إنشاء حساب جديد.'
        : 'This email is already registered. Please log in instead of creating another account.';
    }
    if (error instanceof HttpErrorResponse && error.status === 429) {
      const seconds = Number(error.error?.retryAfterSeconds ?? error.headers.get('Retry-After'));
      const wait = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 60;
      return arabic
        ? `تم إرسال رمز مؤخراً. انتظر ${wait} ثانية قبل طلب رمز آخر.`
        : `A code was requested recently. Wait ${wait} seconds before requesting another.`;
    }
    if (error instanceof HttpErrorResponse && error.status === 503) {
      return arabic
        ? 'تعذر على خادم البريد إرسال الرسالة. حاول لاحقاً أو تواصل مع الدعم.'
        : 'The mail server could not send the message. Try again later or contact support.';
    }
    if (error instanceof HttpErrorResponse && error.status === 400) {
      return arabic
        ? 'انتهت صلاحية التحقق. أكمل اختبار CAPTCHA مرة أخرى.'
        : 'The CAPTCHA check expired or failed. Complete it again and retry.';
    }
    return isResend
      ? (arabic ? 'تعذر إعادة إرسال الرمز. حاول مرة أخرى.' : 'Could not resend the code. Please try again.')
      : (arabic ? 'تعذر إرسال رسالة التحقق. حاول مرة أخرى.' : 'Could not send the verification email. Please try again.');
  }

  onCaptchaSolved(token: string) {
    this.captchaToken = token;
    this.error.set(null);
  }

  onCaptchaExpired() {
    this.captchaToken = '';
    this.error.set(this.lang.isArabic() ? 'انتهت صلاحية التحقق. يرجى إكمال اختبار CAPTCHA مرة أخرى.' : 'The CAPTCHA expired. Please complete it again before registering.');
  }

  get redirectUrl(): '/checkout' | null {
    return this.route.snapshot.queryParamMap.get('redirectUrl') === '/checkout' ? '/checkout' : null;
  }

}