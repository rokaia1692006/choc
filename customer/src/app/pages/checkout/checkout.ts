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
import { finalize } from 'rxjs';
import { PaymentMethod, CartLineRequest } from '../../core/models/order';
import { Error } from 'src/app/shared/components/error/error';
import { CityService } from '../../core/services/city.service';
import type { City } from '@contracts/city';
import * as L from 'leaflet';
@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [FormsModule, RouterModule, CommonModule, LanguagesPipe, CurrencyPipe,Error],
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

  @ViewChild('deliveryMap') deliveryMapElement?: ElementRef<HTMLDivElement>;
  private deliveryMap?: L.Map;
  private deliveryMarker?: L.Marker;
  private mapInitialized = false;
  mapLoading = signal(false);
  mapUnavailable = signal(false);

  error = signal('');
  success = signal('');
  loading = signal(false);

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
    const timer = setInterval(() => this.refreshAvailability(), 10_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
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
          void this.detectCityFromLocation(new L.LatLng(this.latitude()!, this.longitude()!));
        }
      },
      error: () => this.error.set(this.lang.isArabic() ? 'تعذر تحميل مدن التوصيل.' : 'Could not load delivery cities.')
    });
  }

  @HostListener('window:focus')
  refreshWhenVisible() {
    this.refreshAvailability();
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

  refreshAvailability() {
    const lines: CartLineRequest[] = this.cart.cartItems().map(item => ({
      productId: item.product.id,
      quantity: item.quantity,
      selection: item.selection ?? [],
    }));
    if (!lines.length) return;
    this.availabilityLoading.set(true);
    this.order.getAvailability({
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
        }
      },
      error: () => {
        this.availabilityLoading.set(false);
        this.error.set(this.lang.isArabic() ? 'تعذر تحميل مواعيد التوصيل.' : 'Could not load delivery availability.');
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
        ? 'جاري تحميل مواعيد التوصيل. حاول مرة أخرى بعد قليل.'
        : 'Delivery availability is still loading. Please try again shortly.');
      return;
    }

    if (this.form.deliveryDate < this.minDate()) {
      this.error.set(this.lang.isArabic()
        ? `يرجى اختيار ${this.minDate()} أو تاريخاً لاحقاً.`
        : `Please choose ${this.minDate()} or a later date.`);
      return;
    }

    if (this.maxDate() && this.form.deliveryDate > this.maxDate()) {
      this.error.set(this.lang.isArabic()
        ? `يرجى اختيار ${this.maxDate()} أو تاريخاً سابقاً.`
        : `Please choose ${this.maxDate()} or an earlier date.`);
      return;
    }

    if (this.isDateBlocked(this.form.deliveryDate)) {
      this.error.set(this.lang.isArabic()
        ? 'هذا التاريخ غير متاح للتوصيل. يرجى اختيار تاريخ آخر.'
        : 'This date is unavailable. Please choose another date.');
      return;
    }
  }

  handleCheckoutSubmit() {
    this.error.set('');
    this.success.set('');

    if (!this.form.name || !this.form.phone || !this.form.address || !this.form.city) {
      this.error.set(this.lang.isArabic() ? 'يرجى ملء جميع الحقول المطلوبة واختيار موقع التوصيل من الخريطة.' : 'Please complete all required fields and select your delivery location on the map.');
      return;
    }

    if (this.latitude() === null || this.longitude() === null) {
      this.error.set(this.lang.isArabic() ? 'يرجى اختيار موقع التوصيل من الخريطة.' : 'Please select your delivery location on the map.');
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

    if (this.availabilityLoading()) {
      this.error.set(this.lang.isArabic() ? 'جاري التحقق من مواعيد التوصيل...' : 'Checking delivery availability...');
      return;
    }

    if (!this.form.deliveryDate || !this.minDate() || !this.isDateSelectable(this.form.deliveryDate)) {
      this.error.set(this.lang.isArabic() ? 'يرجى اختيار تاريخ توصيل متاح.' : 'Please select a valid delivery date.');
      return;
    }

    this.form.phone = cleanPhone;
    if (!this.auth.isLoggedIn()) {
      this.continueAfterAuth();
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/checkout' } });
      return;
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

  this.order.placeOrder({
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
  }, this.idempotencyKey).pipe(
    finalize(() => this.loading.set(false))
  ).subscribe({
    next: ({ order, paymentUrl }) => {
      sessionStorage.removeItem(this.pendingCheckoutKey);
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
      this.retryOrderId.set(response.error?.code === 'payment_initialization_failed' ? response.error?.orderId ?? null : null);
      this.error.set(response.status === 503
        ? (this.lang.isArabic()
          ? 'تم حفظ الطلب لكن تعذر بدء الدفع بالبطاقة. أعد المحاولة من طلباتي.'
          : 'Your order was saved, but card payment could not start. Retry from My Orders.')
        : response.status === 409
          ? (response.error?.message ?? (this.lang.isArabic() ? 'لم يعد هذا الموعد متاحاً. حدّث المواعيد وحاول مجدداً.' : 'That delivery slot is no longer available. Refresh availability and retry.'))
          : (this.lang.isArabic() ? 'تعذر إنشاء الطلب. حاول مجدداً.' : 'Could not place the order. Please try again.'));
    }
  });
}
private savePendingCheckout() {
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

  private continueAfterAuth() {
    this.savePendingCheckout();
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
      this.error.set(this.lang.isArabic() ? 'الموقع الجغرافي غير مدعوم في هذا المتصفح.' : 'Location is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position => {
        this.setDeliveryLocation(position.coords.latitude, position.coords.longitude);
        void this.initializeDeliveryMap();
      },
      () => this.error.set(this.lang.isArabic() ? 'تعذر تحديد موقعك. أدخل العنوان يدوياً.' : 'Could not determine your location. Enter the address manually.')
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

      this.deliveryMap = L.map(element, { attributionControl: true }).setView([latitude, longitude], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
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
    } catch {
      this.mapUnavailable.set(true);
      this.error.set(this.lang.isArabic()
        ? 'تعذر تحميل الخريطة. يرجى المحاولة مرة أخرى.'
        : 'Could not load the map. Please try again.');
    } finally {
      this.mapLoading.set(false);
      setTimeout(() => this.deliveryMap?.invalidateSize(), 0);
    }
  }

  private setDeliveryLocation(latitude: number, longitude: number): void {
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
        ? 'المنطقة خارج مدن التوصيل المتاحة. يرجى اختيار موقع داخل مدينة مدعومة.'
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
    void this.detectCityFromLocation(position);
    this.refreshAvailability();
  }

  private async detectCityFromLocation(position: L.LatLng): Promise<void> {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${position.lat}&lon=${position.lng}&accept-language=${this.lang.isArabic() ? 'ar' : 'en'}`;
      const response = await fetch(url, { headers: { 'Accept': 'application/json' } });
      if (!response.ok) return;
      const data = await response.json();
      const address = data.address ?? {};
      const house = address.house_number ?? '';
      const street = address.road ?? address.pedestrian ?? address.residential ?? '';
      const exactAddress = [house, street].filter(Boolean).join(' ').trim();
      if (exactAddress) this.form.address = exactAddress;
      else if (typeof data.display_name === 'string') this.form.address = data.display_name;

      const locality = address.city || address.town || address.village || address.county || '';
      if (locality) {
        const city = this.cities().find(item =>
          this.normalizeCityName(item.name.en) === this.normalizeCityName(locality)
          || this.normalizeCityName(item.name.ar) === this.normalizeCityName(locality));
        if (city) {
          this.form.city = city.name.en;
          this.applyCityFee();
        }
      }
    } catch (error) {
      console.warn('Reverse geocoding failed:', error);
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
