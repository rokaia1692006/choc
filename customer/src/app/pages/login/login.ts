import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/services/auth';
import { LanguageService } from '../../core/services/language';
import { LanguagesPipe } from '../../shared/pipes/languages-pipe'; 
import { Error } from 'src/app/shared/components/error/error';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterModule,Error],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  auth = inject(AuthService);
  router = inject(Router);
  lang = inject(LanguageService);
  private route = inject(ActivatedRoute);

  email = '';
  password = '';
  code = '';
  error = signal('');
  loading = signal(false);
  challengeToken = signal<string | null>(null);

  submit() {
    this.error.set('');
    const cleanEmail = this.email.trim();

    if (!this.challengeToken()) {
     
      if (!cleanEmail || !this.password) {
        this.error.set(this.lang.isArabic() ? 'يرجى ملء جميع الحقول المطلوبة.' : 'Please fill in all fields.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        this.error.set(this.lang.isArabic() ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
        return;
      }

      this.loading.set(true);
      this.auth.login(cleanEmail, this.password).subscribe({
        next: res => {
          this.challengeToken.set(res.challengeToken);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set(this.lang.isArabic()
            ? 'تعذر تسجيل الدخول. تحقق من بياناتك وحاول مجدداً.'
            : 'Could not sign in. Check your details and try again.');
        }
      });
    } else {
      
      if (!this.code.trim()) {
        this.error.set(this.lang.isArabic() ? 'يرجى إدخال رمز التحقق.' : 'Please enter the verification code.');
        return;
      }

      this.loading.set(true);
      this.auth.verifyLogin(cleanEmail, this.challengeToken()!, this.code.trim()).subscribe({
        next: () => this.returnAfterLogin(),
        error: () => {
          this.loading.set(false);
          this.error.set(this.lang.isArabic() ? 'الرمز غير صحيح أو منتهي الصلاحية.' : 'Invalid or expired code.');
        }
      });
    }
  }

  backToCredentials() {
    this.challengeToken.set(null);
    this.code = '';
    this.error.set('');
  }

  private returnAfterLogin(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.router.navigateByUrl(returnUrl === '/checkout' ? '/checkout' : '/');
  }

  get returnUrl(): '/checkout' | null {
    return this.route.snapshot.queryParamMap.get('returnUrl') === '/checkout' ? '/checkout' : null;
  }
}