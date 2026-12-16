import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth';
import { LanguageService } from '../../core/services/language';
import { Error } from 'src/app/shared/components/error/error';
import { CityService } from 'src/app/core/services/city.service';
import { City } from '@contracts/city';
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, RouterModule, CommonModule,Error],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  auth = inject(AuthService);
  router = inject(Router);
  lang = inject(LanguageService); 
  private cityService = inject(CityService);
  cities = signal<City[]>([]);

  constructor() {
    // The city must be one of the delivery cities: the server rejects any other name.
    this.cityService.list().subscribe({
      next: cities => this.cities.set(cities),
      error: () => this.cities.set([])
    });
  }
  editing = signal(false);
  saved = signal(false);
  error = signal<string | null>(null); 

  form = {
    name: this.auth.user()?.name || '',
    phone: this.auth.user()?.phone || '',
    address: this.auth.user()?.address || '',
    city: this.auth.user()?.city || '',
    apartment: this.auth.user()?.apartment || '',
  };

  beginEditing(): void {
    this.form = this.profileForm();
    this.error.set(null);
    this.saved.set(false);
    this.editing.set(true);
  }

  cancelEditing(): void {
    this.form = this.profileForm();
    this.error.set(null);
    this.editing.set(false);
  }

  private profileForm() {
    const user = this.auth.user();
    return {
      name: user?.name || '',
      phone: user?.phone || '',
      address: user?.address || '',
      city: user?.city || '',
      apartment: user?.apartment || '',
    };
  }

  save() {
    this.error.set(null);
    this.saved.set(false);
    if (!this.form.name || !this.form.phone || !this.form.address || !this.form.city) {
      this.error.set(
        this.lang.isArabic() 
          ? 'كمّل كل البيانات المطلوبة.' 
          : 'Please fill in all required fields.'
      );
      return;
    }
    const egPhoneRegex = /^(?:\+22)?(?:\+20|20|0)?1[0125]\d{8}$/;
    const cleanPhone = this.form.phone.trim().replace(/\s+/g, '');

    if (!egPhoneRegex.test(cleanPhone)) {
      this.error.set(
        this.lang.isArabic()
          ? 'اكتب رقم موبايل مصري صح (زي ٠١٠١٢٣٤٥٦٧٨).'
          : 'Please enter a valid Egyptian phone number (e.g., 01012345678).'
      );
      return;
    }
    this.form.phone = cleanPhone;

    this.auth.updateProfile(this.form).subscribe({
      next: user => {
        this.form = {
          name: user.name,
          phone: user.phone,
          address: user.address,
          city: user.city,
          apartment: user.apartment || '',
        };
        this.editing.set(false);
        this.saved.set(true);
        setTimeout(() => this.saved.set(false), 2000);
      },
      error: () => this.error.set(this.lang.isArabic() ? 'مقدرناش نحفظ التغييرات.' : 'Could not save your changes.')
    });
  }

  forgetPass() {
    this.router.navigate(['forgetpass']);
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/']);
  }
  Delete() {
    this.router.navigate(['delete']);
  }
}