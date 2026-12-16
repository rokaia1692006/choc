import { Component, DestroyRef, HostListener, inject, signal, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth';
import { CartService } from '../../core/services/cart';
import { OrderService } from '../../core/services/order-service';
import { CurrencyService } from '../../core/services/currency';
import { LanguageService } from '../../core/services/language';
import { LanguagesPipe } from '../../shared/pipes/languages-pipe';
import { CurrencyPipe } from '../../shared/pipes/currency-pipe';
import { Subscription, finalize, switchMap } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PaymentMethod, CartLineRequest } from '../../core/models/order';
import { Error } from 'src/app/shared/components/error/error';
import { CityService } from '../../core/services/city.service';
import { Captcha } from '../../shared/components/captcha/captcha';
import type { City } from '@contracts/city';
import { MapboxService, MapPlace } from '../../core/services/mapbox';
import * as L from 'leaflet';
@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [FormsModule, RouterModule, CommonModule, LanguagesPipe, CurrencyPipe, Error, Captcha],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout implements AfterViewInit {
  auth = inject(AuthService);
  cart = inject(CartService);
  order = inject(OrderService);
  router = inject(Router);
  lang = inject(LanguageService);
  private destroyRef = inject(DestroyRef);
  private cityService = inject(CityService);
  private mapbox = inject(MapboxService);

  @ViewChild('deliveryMap') deliveryMapElement?: ElementRef<HTMLDivElement>;
  @ViewChild(Captcha) accountCaptcha?: Captcha;
  private deliveryMap?: L.Map;
  private deliveryMarker?: L.Marker;
  private mapInitialized = false;
  mapLoading = signal(false);
  mapUnavailable = signal(false);

  searchQuery = '';
  searchResults = signal<MapPlace[]>([]);
  searching = signal(false);
  searchOpen = signal(false);
  private searchTimer?: ReturnType<typeof setTimeout>;
  private searchAbort?: AbortController;

  error = signal('');
  success = signal('');
  loading = signal(false);

  // Optional "create an account with this order" flow for guests. Kept on this same page (instead of
  // sending people to /register) so checking out doesn't feel like it derailed into a separate signup.
  wantsAccount = signal(false);
  accountStep = signal<'details' | 'code'>('details');
  accountCaptchaToken = '';
  accountCode = '';
  sendingAccountCode = signal(false);

  deliveryFee = signal(0); 
  taxRate = signal(0); 
  minDate = signal('');
  maxDate = signal('');
  blockedDates = signal<string[]>([]);
  cardAvailable = signal(false);
  retryOrderId = signal<string | null>(null);
  paymentMethod = signal<PaymentMethod>('cash_on_delivery');
  private idempotencyKey = crypto.randomUUID();
  private readonly pendingCheckoutKey = 'chooc_pending_checkout';

  availabilityLoading = signal(false);
  calendarMonth = signal('');

  cities = signal<City[]>([]);
  latitude = signal<number | null>(null);
  longitude = signal<number | null>(null);
  calculatedDeliveryFee = signal<number | null>(null);
  private lastValidLatitude: number | null = null;
  private lastValidLongitude: number | null = null;

  constructor() {
    this.restorePendingCheckout();
    this.refreshAvailability();
    // Quietly re-check capacity in the background (once a minute, only while the tab is visible) so the calendar stays usable.
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') this.refreshAvailability(true);
    }, 60_000);
    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      this.availabilityRequest?.unsubscribe();
      clearTimeout(this.searchTimer);
      this.searchAbort?.abort();
      this.deliveryMap?.remove();
    });
    this.order.getPaymentMethods().subscribe({
      next: methods => this.cardAvailable.set(methods.card),
      error: () => this.cardAvailable.set(false),
    });
    this.cityService.list().subscribe({
      next: cities => {
        this.cities.set(cities);
        this.applyCityFee();
        if (this.latitude() !== null && this.longitude() !== null) {
          this.detectCityByCoordinates(this.latitude()!, this.longitude()!);
          void this.detectCityFromLocation(this.latitude()!, this.longitude()!);
        }
      },
      error: () => this.error.set(this.lang.isArabic() ? 'مقدرناش نحمّل مدن التوصيل.' : 'Could not load delivery cities.')
    });
  }

  @HostListener('window:focus')
  refreshWhenVisible() {
    this.refreshAvailability(true);
  }

  get subtotal() { return this.cart.cartTotal(); }
  get tax() { return this.subtotal * this.taxRate(); }
  get total() { return this.subtotal + this.deliveryFee() + this.tax; }

  form = {
    name: this.auth.user()?.name || '',
    phone: this.auth.user()?.phone || '',
    address: '',
    city: this.auth.user()?.city || '',
    apartment: this.auth.user()?.apartment || '',
    notes: '',
    deliveryDate: '',
    email: '',
    password: '',
    confirmPassword: ''
  };

  private todayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  dateKeyToDate(key: string): Date {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  get calendarDays(): Array<string | null> {
    let month = this.calendarMonth();
    if (!month) {
      const start = this.minDate() || this.todayKey();
      month = `${start.slice(0, 7)}-01`;
    }
    const first = this.dateKeyToDate(month);
    const year = first.getFullYear();
    const monthIndex = first.getMonth();
    const leading = first.getDay();
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const days: Array<string | null> = [];
    for (let i = 0; i < leading; i++) days.push(null);
    for (let day = 1; day <= lastDay; day++) {
      days.push(`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
    }
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }

  get calendarMonthLabel(): string {
    const key = this.calendarMonth() || `${(this.minDate() || this.todayKey()).slice(0, 7)}-01`;
    const date = this.dateKeyToDate(key);
    return new Intl.DateTimeFormat(this.lang.isArabic() ? 'ar-EG' : 'en-EG', {
      month: 'long', year: 'numeric'
    }).format(date);
  }

  moveCalendarMonth(amount: number): void {
    const key = this.calendarMonth() || `${(this.minDate() || this.todayKey()).slice(0, 7)}-01`;
    const date = this.dateKeyToDate(key);
    date.setMonth(date.getMonth() + amount);
    this.calendarMonth.set(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`);
  }

  isDateSelectable(date: string): boolean {
    return !!this.minDate()
      && date >= this.minDate()
      && (!this.maxDate() || date <= this.maxDate())
      && !this.isDateBlocked(date);
  }

  selectDeliveryDate(date: string): void {
    if (!this.isDateSelectable(date)) return;
    this.form.deliveryDate = date;
    this.error.set('');
  }

  /** Only the latest availability request may update the calendar (an older, slower reply is dropped). */
  private availabilityRequest?: Subscription;

  /** @param background true for the periodic/focus re-check: no loading state (the calendar stays on screen) and no error banner. */
  refreshAvailability(background = false) {
    const lines: CartLineRequest[] = this.cart.cartItems().map(item => ({
      productId: item.product.id,
      quantity: item.quantity,
      selection: item.selection ?? [],
    }));
    if (!lines.length) return;
    if (!background) this.availabilityLoading.set(true);
    this.availabilityRequest?.unsubscribe();
    this.availabilityRequest = this.order.getAvailability({
      lines,
      city: this.form.city || null,
      latitude: this.latitude(),
      longitude: this.longitude(),
    }).subscribe({
      next: availability => {
        this.availabilityLoading.set(false);
        this.minDate.set(availability.earliestDate);
        this.maxDate.set(availability.latestDate);
        this.blockedDates.set(availability.blockedDates);
        if (availability.deliveryFee != null) {
          this.calculatedDeliveryFee.set(Number(availability.deliveryFee));
          this.deliveryFee.set(Number(availability.deliveryFee));
        } else {
          this.calculatedDeliveryFee.set(null);
          this.applyCityFee();
        }
        if (!this.calendarMonth() && this.minDate()) {
          this.calendarMonth.set(`${this.minDate().slice(0, 7)}-01`);
        }
        if (this.form.deliveryDate && !this.isDateSelectable(this.form.deliveryDate)) {
          this.form.deliveryDate = '';
          this.error.set(this.lang.isArabic()
            ? 'اليوم اللي اخترته اتحجز خلاص. اختار يوم تاني.'
            : 'The date you picked just became unavailable. Please choose another date.');
        }
      },
      error: () => {
        this.availabilityLoading.set(false);
        if (!background) this.error.set(this.lang.isArabic() ? 'مقدرناش نحمّل مواعيد التوصيل.' : 'Could not load delivery availability.');
      },
    });
  }

  isDateBlocked(dateStr: string): boolean {
    return this.blockedDates().includes(dateStr);
  }

  onDeliveryDateChange(date: string): void {
    this.form.deliveryDate = date ?? '';
    this.onDateChange();
  }

  onDateChange() {
    this.error.set('');
    if (!this.form.deliveryDate) return;

    if (!this.minDate()) {
      this.error.set(this.lang.isArabic()
        ? 'المواعيد لسه بتحمّل. جرّب كمان شوية.'
        : 'Delivery availability is still loading. Please try again shortly.');
      return;
    }

    if (this.form.deliveryDate < this.minDate()) {
      this.error.set(this.lang.isArabic()
        ? `اختار يوم ${this.minDate()} أو بعده.`
        : `Please choose ${this.minDate()} or a later date.`);
      return;
    }

    if (this.maxDate() && this.form.deliveryDate > this.maxDate()) {
      this.error.set(this.lang.isArabic()
        ? `اختار يوم ${this.maxDate()} أو قبله.`
        : `Please choose ${this.maxDate()} or an earlier date.`);
      return;
    }

    if (this.isDateBlocked(this.form.deliveryDate)) {
      this.error.set(this.lang.isArabic()
        ? 'مفيش توصيل اليوم ده. اختار يوم تاني.'
        : 'This date is unavailable. Please choose another date.');
      return;
    }
  }

  handleCheckoutSubmit() {
    this.error.set('');
    this.success.set('');

    if (!this.form.name || !this.form.phone || !this.form.address || !this.form.city) {
      this.error.set(this.lang.isArabic() ? 'كمّل كل البيانات المطلوبة وحدد مكان التوصيل على الخريطة.' : 'Please complete all required fields and select your delivery location on the map.');
      return;
    }

    if (this.latitude() === null || this.longitude() === null) {
      this.error.set(this.lang.isArabic() ? 'حدد مكان التوصيل على الخريطة.' : 'Please select your delivery location on the map.');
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

    if (this.availabilityLoading()) {
      this.error.set(this.lang.isArabic() ? 'بنشوف مواعيد التوصيل...' : 'Checking delivery availability...');
      return;
    }

    if (!this.form.deliveryDate || !this.minDate() || !this.isDateSelectable(this.form.deliveryDate)) {
      this.error.set(this.lang.isArabic() ? 'اختار يوم توصيل متاح.' : 'Please select a valid delivery date.');
      return;
    }

    this.form.phone = cleanPhone;

    if (!this.auth.isLoggedIn()) {
      const email = this.form.email.trim();
      if (this.wantsAccount()) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          this.error.set(this.lang.isArabic() ? 'اكتب إيميل صح.' : 'Please enter a valid email address.');
          return;
        }
        if (this.form.password.length < 8) {
          this.error.set(this.lang.isArabic() ? 'كلمة السر لازم تكون ٨ حروف على الأقل.' : 'Password must be at least 8 characters.');
          return;
        }
        if (this.form.password !== this.form.confirmPassword) {
          this.error.set(this.lang.isArabic() ? 'كلمتين السر مش زي بعض.' : 'Passwords do not match.');
          return;
        }
        if (this.accountStep() !== 'code' || !this.accountCode.trim()) {
          this.error.set(this.lang.isArabic()
            ? 'أكّد إيميلك الأول عشان نعمل الحساب ونكمّل الطلب.'
            : 'Please verify your email above to finish creating your account before placing the order.');
          return;
        }
      } else if (this.accountStep() !== 'code' || !this.accountCode.trim()) {
        this.error.set(this.lang.isArabic()
          ? 'أكّد إيميلك الأول قبل ما تكمّل الطلب.'
          : 'Please verify your email above before placing the order.');
        return;
      }
    }

    this.placeOrder();
  }
  private placeOrder(): void {
  if (this.loading()) return;
  this.loading.set(true);
  const cartItems = this.cart.cartItems();
  const firstCartProductId = cartItems[0]?.product.id;

  const lines: CartLineRequest[] = cartItems.map(item => ({
    productId: item.product.id,
    quantity: item.quantity,
    selection: item.selection ?? []
  }));

  const basePayload = {
    customerName: this.form.name,
    phone: this.form.phone,
    address: this.form.address,
    city: this.form.city,
    apartment: this.form.apartment,
    notes: this.form.notes,
    deliveryDate: this.form.deliveryDate,
    paymentMethod: this.paymentMethod(),
    lines,
    latitude: this.latitude(),
    longitude: this.longitude()
  };

  const isGuest = !this.auth.isLoggedIn();
  const creatingAccount = isGuest && this.wantsAccount();
  const email = this.form.email.trim();

  // Guests always verify their email: "registration" when creating an account, otherwise "checkout".
  const request$ = isGuest
    ? this.auth.confirmVerification(email, creatingAccount ? 'registration' : 'checkout', this.accountCode.trim()).pipe(
        switchMap(verificationToken => this.order.placeOrder(creatingAccount
          ? { ...basePayload, email, createAccount: true, password: this.form.password, verificationToken }
          : { ...basePayload, email, verificationToken },
          this.idempotencyKey))
      )
    : this.order.placeOrder({ ...basePayload, email: null }, this.idempotencyKey);

  request$.pipe(
    finalize(() => this.loading.set(false))
  ).subscribe({
    next: ({ order, paymentUrl, account }) => {
      sessionStorage.removeItem(this.pendingCheckoutKey);
      if (account) this.auth.setUser(account);
      this.cart.clearCart();
      this.idempotencyKey = crypto.randomUUID();
      if (paymentUrl) {
        window.location.href = paymentUrl;
        return;
      }
      if (this.auth.isLoggedIn()) this.router.navigate(['/orders']);
      else if (firstCartProductId !== undefined) this.router.navigate(['/product', firstCartProductId]);
      else this.router.navigateByUrl('/shop');
      this.success.set(order.id);
    },
    error: response => {
      if (isGuest && !creatingAccount && response.status === 401) {
        this.error.set(this.lang.isArabic() ? 'الكود غلط أو انتهى. اطلب كود جديد.' : 'That code is invalid or expired. Request a new code and try again.');
        return;
      }
      if (creatingAccount && (response.status === 401 || response.status === 409)) {
        this.error.set(response.status === 409
          ? (this.lang.isArabic() ? 'الإيميل أو الرقم ده متسجل قبل كده. سجّل دخول بدل ما تعمل حساب جديد.' : 'This email or phone number is already registered. Please log in instead of creating another account.')
          : (this.lang.isArabic() ? 'الكود غلط أو انتهى. اطلب كود جديد.' : 'That code is invalid or expired. Request a new code and try again.'));
        return;
      }
      this.retryOrderId.set(response.error?.code === 'payment_initialization_failed' ? response.error?.orderId ?? null : null);
      this.error.set(response.status === 503
        ? (this.lang.isArabic()
          ? 'طلبك اتسجل، بس الدفع بالكارت مبدأش. جرّب تاني من "طلباتي".'
          : 'Your order was saved, but card payment could not start. Retry from My Orders.')
        : response.status === 409
          ? (response.error?.message ?? (this.lang.isArabic() ? 'الميعاد ده اتحجز خلاص. اختار ميعاد تاني.' : 'That delivery slot is no longer available. Refresh availability and retry.'))
          : (this.lang.isArabic() ? 'مقدرناش نسجل الطلب. جرّب تاني.' : 'Could not place the order. Please try again.'));
    }
  });
}

  onWantsAccountChange(checked: boolean): void {
    this.wantsAccount.set(checked);
    this.accountStep.set('details');
    this.accountCode = '';
    this.error.set('');
  }

  sendAccountCode(): void {
    this.error.set('');
    const email = this.form.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error.set(this.lang.isArabic() ? 'اكتب إيميل صح.' : 'Please enter a valid email address.');
      return;
    }
    if (this.wantsAccount() && this.form.password.length < 8) {
      this.error.set(this.lang.isArabic() ? 'كلمة السر لازم تكون ٨ حروف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }
    if (this.wantsAccount() && this.form.password !== this.form.confirmPassword) {
      this.error.set(this.lang.isArabic() ? 'كلمتين السر مش زي بعض.' : 'Passwords do not match.');
      return;
    }
    if (!this.accountCaptchaToken) {
      this.error.set(this.lang.isArabic() ? 'كمّل خطوة التحقق الأول.' : 'Please complete the CAPTCHA.');
      return;
    }

    this.sendingAccountCode.set(true);
    this.auth.startVerification(email, this.wantsAccount() ? 'registration' : 'checkout', this.accountCaptchaToken).pipe(
      finalize(() => {
        this.sendingAccountCode.set(false);
        this.accountCaptchaToken = '';
        this.accountCaptcha?.reset();
      })
    ).subscribe({
      next: () => {
        this.accountStep.set('code');
        this.success.set(this.lang.isArabic() ? 'بعتنالك كود التأكيد على إيميلك.' : 'A verification code was sent to your email.');
      },
      error: error => this.error.set(this.accountVerificationError(error)),
    });
  }

  backToAccountDetails(): void {
    this.accountStep.set('details');
    this.accountCode = '';
    this.error.set('');
  }

  onAccountCaptchaSolved(token: string): void {
    this.accountCaptchaToken = token;
    this.error.set('');
  }

  onAccountCaptchaExpired(): void {
    this.accountCaptchaToken = '';
    this.error.set(this.lang.isArabic() ? 'خطوة التحقق انتهت. اعملها تاني.' : 'The CAPTCHA expired. Please complete it again.');
  }

  private accountVerificationError(error: unknown): string {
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
    return arabic ? 'مقدرناش نبعت الكود. جرّب تاني.' : 'Could not send the verification email. Please try again.';
  }
// Called when the user deliberately navigates to /login or /register mid-checkout (e.g. an existing
  // customer who'd rather sign in than use the inline guest flow), so their entered details survive the trip.
  savePendingCheckout() {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(this.pendingCheckoutKey, JSON.stringify({
      form: this.form,
      paymentMethod: this.paymentMethod()
    }));
  }

  private restorePendingCheckout() {
    if (typeof sessionStorage === 'undefined') return;
    try {
      const pending = JSON.parse(sessionStorage.getItem(this.pendingCheckoutKey) ?? 'null');
      if (!pending) return;
      this.form = { ...this.form, ...pending.form };
      if (pending.paymentMethod === 'cash_on_delivery' || pending.paymentMethod === 'card') {
        this.paymentMethod.set(pending.paymentMethod);
      }
    } catch {
      sessionStorage.removeItem(this.pendingCheckoutKey);
    }
  }

  applyCityFee(): void {
    const cityName = this.form.city.trim();
    const city = this.cities().find(item =>
      item.name.en === cityName || item.name.ar === cityName
    );
    const cityFee = city?.deliveryFee ?? 0;
    this.deliveryFee.set(this.calculatedDeliveryFee() ?? cityFee);
  }

  onCityChange(): void {
    this.applyCityFee();
    this.refreshAvailability();
  }

  useMyLocation(): void {
    if (!navigator.geolocation) {
      this.error.set(this.lang.isArabic() ? 'المتصفح ده مش بيدعم تحديد المكان.' : 'Location is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position => {
        this.setDeliveryLocation(position.coords.latitude, position.coords.longitude);
        void this.initializeDeliveryMap();
      },
      () => this.error.set(this.lang.isArabic() ? 'مقدرناش نحدد مكانك. اكتب العنوان بنفسك.' : 'Could not determine your location. Enter the address manually.')
    );
  }
  ngAfterViewInit(): void {
    void this.initializeDeliveryMap();
  }

  private async initializeDeliveryMap(): Promise<void> {
    if (this.mapInitialized) return;

    const element = this.deliveryMapElement?.nativeElement;
    if (!element) return;

    this.mapLoading.set(true);
    try {
      const latitude = this.latitude() ?? 30.0444;
      const longitude = this.longitude() ?? 31.2357;

      const config = await this.mapbox.config();
      if (!config.accessToken) throw new globalThis.Error('Mapbox access token is not configured (set Mapbox__AccessToken on the API).');
      if (this.mapInitialized) return;

      this.deliveryMap = L.map(element, { attributionControl: true }).setView([latitude, longitude], 15);
      L.tileLayer(this.mapbox.tileUrl(config), {
        attribution: this.mapbox.attribution,
        tileSize: 512,
        zoomOffset: -1,
        maxZoom: 20,
      }).addTo(this.deliveryMap);

      const deliveryIcon = L.icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });

      this.deliveryMarker = L.marker([latitude, longitude], { draggable: true, icon: deliveryIcon }).addTo(this.deliveryMap);
      this.deliveryMarker.on('dragend', () => {
        const position = this.deliveryMarker?.getLatLng();
        if (position) this.setDeliveryLocation(position.lat, position.lng);
      });
      this.deliveryMap.on('click', (event: L.LeafletMouseEvent) => {
        this.setDeliveryLocation(event.latlng.lat, event.latlng.lng);
      });

      this.mapInitialized = true;
      this.mapUnavailable.set(false);

      if (this.latitude() === null && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          current => this.setDeliveryLocation(current.coords.latitude, current.coords.longitude),
          () => {},
          { enableHighAccuracy: true, timeout: 10_000 }
        );
      }
    } catch (error) {
      console.warn('Delivery map failed to load:', error);
      this.mapUnavailable.set(true);
      this.error.set(this.lang.isArabic()
        ? 'الخريطة محمّلتش. جرّب تاني.'
        : 'Could not load the map. Please try again.');
    } finally {
      this.mapLoading.set(false);
      setTimeout(() => this.deliveryMap?.invalidateSize(), 0);
    }
  }

  onSearchInput(): void {
    clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    const query = this.searchQuery.trim();
    if (query.length < 3) {
      this.searchResults.set([]);
      this.searching.set(false);
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => void this.runSearch(query), 300);
  }

  private async runSearch(query: string): Promise<void> {
    const abort = new AbortController();
    this.searchAbort = abort;
    try {
      const near = this.latitude() !== null && this.longitude() !== null
        ? { latitude: this.latitude()!, longitude: this.longitude()! }
        : this.firstCityCenter();
      const results = await this.mapbox.search(query, this.lang.isArabic() ? 'ar' : 'en', near, abort.signal);
      if (abort.signal.aborted) return;
      this.searchResults.set(results);
      this.searchOpen.set(true);
    } catch (error) {
      if (!abort.signal.aborted) {
        console.warn('Address search failed:', error);
        this.searchResults.set([]);
      }
    } finally {
      if (this.searchAbort === abort) this.searching.set(false);
    }
  }

  selectSearchResult(place: MapPlace): void {
    this.searchOpen.set(false);
    this.searchResults.set([]);
    this.searchQuery = place.fullAddress || place.name;
    this.deliveryMap?.setZoom(Math.max(this.deliveryMap.getZoom(), 17));
    this.setDeliveryLocation(place.latitude, place.longitude, place);
  }

  closeSearchSoon(): void {
    setTimeout(() => this.searchOpen.set(false), 150);
  }

  private firstCityCenter(): { latitude: number; longitude: number } | undefined {
    const city = this.cities().find(item => item.isActive && item.latitude != null && item.longitude != null);
    return city ? { latitude: city.latitude!, longitude: city.longitude! } : undefined;
  }

  private setDeliveryLocation(latitude: number, longitude: number, place?: MapPlace): void {
    const allowedCity = this.detectCityByCoordinates(latitude, longitude);
    if (!allowedCity) {
      this.form.address = '';
      this.form.city = '';
      this.latitude.set(this.lastValidLatitude);
      this.longitude.set(this.lastValidLongitude);

      const rollback = this.lastValidLatitude !== null && this.lastValidLongitude !== null
        ? new L.LatLng(this.lastValidLatitude, this.lastValidLongitude)
        : null;
      if (rollback) {
        this.deliveryMarker?.setLatLng(rollback);
        this.deliveryMap?.panTo(rollback);
      }

      this.error.set(this.lang.isArabic()
        ? 'إحنا مش بنوصّل للمكان ده. اختار مكان جوه مدينة من مدن التوصيل.'
        : 'This location is outside our available delivery cities. Please select a supported city.');
      return;
    }

    this.lastValidLatitude = latitude;
    this.lastValidLongitude = longitude;
    this.latitude.set(latitude);
    this.longitude.set(longitude);
    this.error.set('');

    const position = new L.LatLng(latitude, longitude);
    this.deliveryMarker?.setLatLng(position);
    this.deliveryMap?.panTo(position);
    if (place) this.applyPlace(place);
    else void this.detectCityFromLocation(latitude, longitude);
    this.refreshAvailability();
  }

  private async detectCityFromLocation(latitude: number, longitude: number): Promise<void> {
    try {
      const place = await this.mapbox.reverse(latitude, longitude, this.lang.isArabic() ? 'ar' : 'en');
      if (place && this.latitude() === latitude && this.longitude() === longitude) this.applyPlace(place);
    } catch (error) {
      console.warn('Reverse geocoding failed:', error);
    }
  }

  private applyPlace(place: MapPlace): void {
    const address = place.streetAddress || place.fullAddress || place.name;
    if (address) this.form.address = address;

    const locality = place.locality;
    if (!locality) return;
    const city = this.cities().find(item =>
      this.normalizeCityName(item.name.en) === this.normalizeCityName(locality)
      || this.normalizeCityName(item.name.ar) === this.normalizeCityName(locality));
    if (city) {
      this.form.city = city.name.en;
      this.applyCityFee();
    }
  }
  private detectCityByCoordinates(latitude: number, longitude: number): boolean {
    const distanceKm = (lat: number, lng: number) => {
      const toRadians = (value: number) => value * Math.PI / 180;
      const earthRadiusKm = 6371;
      const dLat = toRadians(latitude - lat);
      const dLng = toRadians(longitude - lng);
      const a = Math.sin(dLat / 2) ** 2
        + Math.cos(toRadians(lat)) * Math.cos(toRadians(latitude)) * Math.sin(dLng / 2) ** 2;
      return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
    };

    const cities = this.cities();
    const city = cities.find(item =>
      item.isActive
      && item.latitude != null
      && item.longitude != null
      && distanceKm(item.latitude, item.longitude) <= (item.serviceRadiusKm ?? 20));
    if (city) {
      this.form.city = city.name.en;
      this.applyCityFee();
      return true;
    }

    const selectedCity = cities.find(item =>
      item.isActive
      && (item.name.en === this.form.city || item.name.ar === this.form.city));
    if (selectedCity && (selectedCity.latitude == null || selectedCity.longitude == null)) return true;

    return !cities.some(item => item.isActive && item.latitude != null && item.longitude != null)
      && cities.some(item => item.isActive);
  }

  private normalizeCityName(value: string): string {
    return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
}
