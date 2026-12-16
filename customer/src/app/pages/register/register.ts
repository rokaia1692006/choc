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
    this.error.set(this.lang.isArabic() ? 'كمّل كل البيانات المطلوبة.' : 'Please fill in all required fields.');
    return;
  }
    if (this.form.password !== this.form.confirmPassword) {
      this.error.set(this.lang.isArabic() ? 'كلمتين السر مش زي بعض.' : 'Passwords do not match.');
      return;
    }

    if (this.form.password.length < 8) {
      this.error.set(this.lang.isArabic() ? 'كلمة السر لازم تكون ٨ حروف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email.trim())) {
      this.error.set(this.lang.isArabic() ? 'اكتب إيميل صح.' : 'Please enter a valid email address.');
      return;
    }

    if (!this.captchaToken) {
      this.error.set(this.lang.isArabic() ? 'كمّل خطوة التحقق الأول.' : 'Please complete the CAPTCHA.');
      return;
    }

    
const egPhoneRegex = /^(?:\+?20|0)?1[0125]\d{8}$/;
    const cleanPhone = this.form.phone.trim().replace(/\s+/g, ''); 

    if (!egPhoneRegex.test(cleanPhone)) {
      this.error.set(
        this.lang.isArabic() 
          ? 'اكتب رقم موبايل مصري صح (زي ٠١٠١٢٣٤٥٦٧٨).' 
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
        this.success.set(this.lang.isArabic() ? 'الكود في السكة. بص على إيميلك كمان شوية.' : 'Your verification code is queued for delivery. Check your email shortly.');
      },
      error: error => this.error.set(this.verificationError(error, false)),
    });
  }

  submitEmailVerification() {
    this.error.set(null);
    this.success.set(null);
    if (!this.emailVerificationCode.trim()) {
      this.error.set(this.lang.isArabic() ? 'اكتب الكود اللي وصلك على الإيميل.' : 'Enter the verification code sent to your email.');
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
        ? (this.lang.isArabic() ? 'الكود غلط أو انتهى. اطلب كود جديد.' : 'That code is invalid or expired. Request a new code and try again.')
        : error.status === 409
          ? (this.lang.isArabic() ? 'الإيميل أو الرقم ده متسجل قبل كده. سجّل دخول أحسن.' : 'This email or phone number is already registered. Please log in instead.')
          : (this.lang.isArabic() ? 'الإيميل اتأكد، بس الحساب ماتعملش. راجع البيانات وجرّب تاني.' : 'Email verification passed, but the account could not be created. Check your details and try again.')),
    });
  }

  resendEmailVerification() {
    this.error.set(null);
    this.success.set(null);
    if (!this.captchaToken) {
      this.error.set(this.lang.isArabic() ? 'كمّل خطوة التحقق الأول.' : 'Complete the CAPTCHA first.');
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
        this.success.set(this.lang.isArabic() ? 'بعتنالك كود جديد. بص على إيميلك كمان شوية.' : 'A new verification code is queued for delivery. Check your email shortly.');
      },
      error: error => this.error.set(this.verificationError(error, true)),
    });
  }

  private verificationError(error: unknown, isResend: boolean): string {
    const arabic = this.lang.isArabic();
    if (error instanceof HttpErrorResponse && error.status === 409) {
      return arabic
        ? 'الإيميل ده متسجل قبل كده. سجّل دخول بدل ما تعمل حساب جديد.'
        : 'This email is already registered. Please log in instead of creating another account.';
    }
    if (error instanceof HttpErrorResponse && error.status === 429) {
      const seconds = Number(error.error?.retryAfterSeconds ?? error.headers.get('Retry-After'));
      const wait = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 60;
      return arabic
        ? `لسه باعتينلك كود. استنى ${wait} ثانية وبعدين اطلب تاني.`
        : `A code was requested recently. Wait ${wait} seconds before requesting another.`;
    }
    if (error instanceof HttpErrorResponse && error.status === 503) {
      return arabic
        ? 'الإيميل موصلش. جرّب كمان شوية أو كلمنا.'
        : 'The mail server could not send the message. Try again later or contact support.';
    }
    if (error instanceof HttpErrorResponse && error.status === 400) {
      return arabic
        ? 'خطوة التحقق انتهت. اعملها تاني.'
        : 'The CAPTCHA check expired or failed. Complete it again and retry.';
    }
    return isResend
      ? (arabic ? 'مقدرناش نبعت الكود تاني. جرّب كمان مرة.' : 'Could not resend the code. Please try again.')
      : (arabic ? 'مقدرناش نبعت الكود. جرّب تاني.' : 'Could not send the verification email. Please try again.');
  }

  onCaptchaSolved(token: string) {
    this.captchaToken = token;
    this.error.set(null);
  }

  onCaptchaExpired() {
    this.captchaToken = '';
    this.error.set(this.lang.isArabic() ? 'خطوة التحقق انتهت. اعملها تاني.' : 'The CAPTCHA expired. Please complete it again before registering.');
  }

  get redirectUrl(): '/checkout' | null {
    return this.route.snapshot.queryParamMap.get('redirectUrl') === '/checkout' ? '/checkout' : null;
  }

}