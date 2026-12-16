import { Component, OnInit, OnDestroy, inject, signal, ViewChild, ElementRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ScheduleService } from '../../core/services/schedule.service';
import { ScheduleSettings, WeekCapacity } from '../../core/models/dashboard.model';
import * as L from 'leaflet';
import { CityService } from '../../core/services/city.service';
import { City } from '@contracts/city';
import { Calender } from '../../shared/components/calender/calender';
import { DateRange } from '../../shared/utils/dates';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, Calender],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class SettingsPage implements OnInit, OnDestroy {
  private api = inject(ScheduleService);
  private citiesApi = inject(CityService);

  settings = signal<ScheduleSettings | null>(null);
  message = signal('');
  error = signal('');

  @ViewChild('originMap') originMapElement?: ElementRef<HTMLDivElement>;
  @ViewChild('cityMap') cityMapElement?: ElementRef<HTMLDivElement>;

  private originMap?: L.Map;
  private originMarker?: L.Marker;
  private mapInitialized = false;

  private citySelectionMap?: L.Map;
  private citySelectionMarker?: L.Marker;
  private cityMapInitialized = false;

  mapLoading = signal(false);
  mapUnavailable = signal(false);

  activeTab = signal<'delivery' | 'cities'>('delivery');
  cities = signal<City[]>([]);
  cityDraft: City = { id: '', name: { en: '', ar: '' }, isActive: true, sortOrder: 0, deliveryFee: 40, useFixedDeliveryFee: false, latitude: null, longitude: null, serviceRadiusKm: 20 };
  closed = signal<ReadonlySet<string>>(new Set());
  weeks = signal<WeekCapacity[]>([]);
  /** Editable per-week limit inputs, keyed by week start. */
  weekInputs: Record<string, number | null> = {};
  cityMapAddress = '';

  ngOnInit(): void {
    this.load();
    this.loadCities();
    this.loadWeeks();
  }

  ngOnDestroy(): void {
    this.originMap?.remove();
    this.citySelectionMap?.remove();
  }

  private async initializeMap(): Promise<void> {
    if (this.mapInitialized) {
      const settings = this.settings();
      if (settings?.originLatitude != null && settings.originLongitude != null) {
        const position = new L.LatLng(settings.originLatitude, settings.originLongitude);
        this.originMarker?.setLatLng(position);
        this.originMap?.panTo(position);
      }
      return;
    }

    this.mapLoading.set(true);
    try {
      const element = this.originMapElement?.nativeElement;
      if (!element) return;

      const settings = this.settings();
      const latitude = settings?.originLatitude ?? 30.0444;
      const longitude = settings?.originLongitude ?? 31.2357;
      const position = new L.LatLng(latitude, longitude);

      this.originMap = L.map(element).setView(position, 13);

      L.tileLayer(`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, {
        maxZoom: 19,
      }).addTo(this.originMap);

      const originIcon = L.icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });

      this.originMarker = L.marker(position, { draggable: true, icon: originIcon }).addTo(this.originMap);

      this.originMarker.on('dragend', (event: L.DragEndEvent) => {
        const latLng = event.target.getLatLng();
        void this.selectOrigin(latLng);
      });
      this.originMap.on('click', (event: L.LeafletMouseEvent) => {
        const latLng = event.latlng;
        void this.selectOrigin(latLng);
      });

      this.mapInitialized = true;
      setTimeout(() => this.originMap?.invalidateSize({ pan: false, animate: false }), 30);
    } catch {
      this.mapUnavailable.set(true);
      this.error.set('Could not load the map.');
    } finally {
      this.mapLoading.set(false);
    }
  }

  tabChanged(tab: 'delivery' | 'cities'): void {
    this.activeTab.set(tab);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (tab === 'delivery' && this.mapInitialized) {
          this.originMap?.invalidateSize({ pan: false, animate: false });
        }
        if (tab === 'cities') {
          void this.initializeCityMap();
          this.citySelectionMap?.invalidateSize({ pan: false, animate: false });
        }
      });
    });
  }

  private async initializeCityMap(): Promise<void> {
    if (this.cityMapInitialized) return;
    const element = this.cityMapElement?.nativeElement;
    if (!element) return;

    this.citySelectionMap = L.map(element).setView([30.0444, 31.2357], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 19,
    }).addTo(this.citySelectionMap);

    const icon = L.icon({
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
    });

    this.citySelectionMarker = L.marker([30.0444, 31.2357], { draggable: true, icon }).addTo(this.citySelectionMap);
    this.citySelectionMarker.on('dragend', (event: L.DragEndEvent) => void this.selectCityLocation(event.target.getLatLng()));
    this.citySelectionMap.on('click', (event: L.LeafletMouseEvent) => void this.selectCityLocation(event.latlng));
    this.cityMapInitialized = true;
  }

  private async selectCityLocation(position: L.LatLng): Promise<void> {
    this.citySelectionMarker?.setLatLng(position);
    this.citySelectionMap?.panTo(position);

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${position.lat}&lon=${position.lng}&accept-language=en`;
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Reverse geocoding failed');
      const data = await response.json();
      const address = data.address ?? {};
      const englishCity = address.city ?? address.town ?? address.village ?? address.county ?? '';
      if (!englishCity) throw new Error('No city returned');

      const arabicResponse = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${position.lat}&lon=${position.lng}&accept-language=ar`, { headers: { Accept: 'application/json' } });
      const arabicData = arabicResponse.ok ? await arabicResponse.json() : null;
      const arabicAddress = arabicData?.address ?? {};
      const arabicCity = arabicAddress.city ?? arabicAddress.town ?? arabicAddress.village ?? arabicAddress.county ?? '';

      this.cityDraft.name = { en: englishCity, ar: arabicCity };
      this.cityDraft.latitude = position.lat;
      this.cityDraft.longitude = position.lng;
      this.cityMapAddress = typeof data.display_name === 'string' ? data.display_name : '';
      this.error.set('');
      this.message.set(`Selected ${englishCity}${arabicCity ? ` / ${arabicCity}` : ''}.`);
    } catch {
      this.cityDraft.name = { en: '', ar: '' };
      this.cityMapAddress = '';
      this.error.set('Could not identify a known city at this location. Try another spot.');
    }
  }

  private async selectOrigin(position: L.LatLng, formattedAddress?: string): Promise<void> {
    const settings = this.settings();
    if (!settings) return;

    const latitude = position.lat;
    const longitude = position.lng;
    settings.originLatitude = latitude;
    settings.originLongitude = longitude;

    this.originMarker?.setLatLng(position);
    this.originMap?.panTo(position);

    if (formattedAddress) {
      settings.originAddress = formattedAddress;
      return;
    }

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=en`;
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (response.ok) {
        const data = await response.json();
        const address = data.address ?? {};
        const resolvedCity = address.city ?? address.town ?? address.village ?? address.county ?? '';
        const normalized = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        const matchedCity = this.cities().find(city =>
          city.isActive && (
            normalized(city.name.en) === normalized(resolvedCity)
            || normalized(city.name.ar) === normalized(resolvedCity)
          )
        );

        if (!matchedCity) {
          settings.originAddress = '';
          settings.originLatitude = null;
          settings.originLongitude = null;
          this.error.set('Please choose an address inside one of the active delivery cities.');
          return;
        }

        if (typeof data.display_name === 'string') settings.originAddress = data.display_name;
        this.error.set('');
      }
    } catch {
      // Coordinates remain valid even if reverse geocoding is temporarily unavailable.
    }
  }

  load(): void {
    this.api.settings().subscribe({
      next: settings => {
        this.settings.set({
          dailyOrderLimit: settings.dailyOrderLimit ?? 25,
          dailyProductionUnitLimit: settings.dailyProductionUnitLimit ?? 100,
          acceptingOrders: settings.acceptingOrders ?? true,
          pausedMessage: settings.pausedMessage ?? null,
          pausedMessageAr: settings.pausedMessageAr ?? null,
          openWeekdays: settings.openWeekdays ?? [0, 1, 2, 3, 4, 5, 6],
          leadTimeDays: settings.leadTimeDays ?? 2,
          maxBookingDaysAhead: settings.maxBookingDaysAhead ?? 180,
          originAddress: settings.originAddress ?? '',
          originLatitude: settings.originLatitude ?? null,
          originLongitude: settings.originLongitude ?? null,
          deliveryBaseFee: settings.deliveryBaseFee ?? 40,
          deliveryMinimumFee: settings.deliveryMinimumFee ?? 40,
          fuelPricePerLiter: settings.fuelPricePerLiter ?? 0,
          vehicleEfficiencyKmPerLiter: settings.vehicleEfficiencyKmPerLiter ?? 0,
          deliveryPricePerKm: settings.deliveryPricePerKm ?? 0,
          weeklyUnitLimit: settings.weeklyUnitLimit ?? 0,
        });
        setTimeout(() => void this.initializeMap(), 0);
      },
      error: () => this.error.set('Could not load delivery settings.'),
    });
  }

  loadCities(): void {
    this.citiesApi.adminList().subscribe({
      next: cities => this.cities.set(cities.sort((a, b) => a.sortOrder - b.sortOrder)),
      error: () => this.error.set('Could not load delivery cities.')
    });
  }

  save(): void {
    const settings = this.settings();
    if (!settings) return;

    if (settings.originLatitude === null || settings.originLongitude === null || !settings.originAddress?.trim()) {
      this.error.set('Please select the admin origin location on the map.');
      return;
    }

    if ((settings.maxBookingDaysAhead ?? 180) < 1 || (settings.maxBookingDaysAhead ?? 180) > 366
      || (settings.deliveryBaseFee ?? 40) < 0
      || (settings.deliveryMinimumFee ?? 40) < 0
      || (settings.fuelPricePerLiter ?? 0) < 0
      || (settings.vehicleEfficiencyKmPerLiter ?? 0) < 0
      || (settings.deliveryPricePerKm ?? 0) < 0) {
      this.error.set('Please enter valid non-negative pricing values and a booking horizon from 1 to 366 days.');
      return;
    }

    if (!this.isWholeNumber(settings.dailyOrderLimit, 1000)
      || !this.isWholeNumber(settings.dailyProductionUnitLimit, 100000)
      || !this.isWholeNumber(settings.weeklyUnitLimit ?? 0, 1000000)) {
      this.error.set('Capacity limits must be whole numbers of 0 or more (0 means no limit).');
      return;
    }

    this.api.saveSettings(settings).subscribe({
      next: () => {
        this.error.set('');
        this.message.set('Delivery settings saved.');
        this.loadWeeks();
      },
      error: () => this.error.set('Could not save delivery settings.'),
    });
  }

  useMyOriginLocation(): void {
    if (!navigator.geolocation) {
      this.error.set('Location is not supported by this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        const location = new L.LatLng(position.coords.latitude, position.coords.longitude);
        if (!this.originMap) {
          void this.initializeMap().then(() => this.selectOrigin(location));
        } else {
          void this.selectOrigin(location);
        }
      },
      () => this.error.set('Could not determine your location. Allow location access and try again.')
    );
  }

  addCity(): void {
    const name = this.cityDraft.name;
    if (!name.en.trim()) {
      this.error.set('Enter a city name before adding it.');
      return;
    }
    const body = {
      name: { en: name.en.trim(), ar: name.ar?.trim() ?? '' },
      isActive: this.cityDraft.isActive,
      sortOrder: this.cityDraft.sortOrder,
      deliveryFee: this.cityDraft.deliveryFee,
      useFixedDeliveryFee: this.cityDraft.useFixedDeliveryFee,
      latitude: this.cityDraft.latitude,
      longitude: this.cityDraft.longitude,
      serviceRadiusKm: this.cityDraft.serviceRadiusKm
    };
    this.citiesApi.create(body).subscribe({
      next: city => {
        this.cities.update(items => [...items, city].sort((a, b) => a.sortOrder - b.sortOrder));
        this.cityDraft = { id: '', name: { en: '', ar: '' }, isActive: true, sortOrder: 0, deliveryFee: 40, useFixedDeliveryFee: false, latitude: null, longitude: null, serviceRadiusKm: 20 };
        this.error.set('');
        this.message.set('Delivery city added.');
      },
      error: () => this.error.set('Could not add the delivery city.')
    });
  }

  saveCity(city: City): void {
    this.citiesApi.update(city.id, {
      name: city.name,
      isActive: city.isActive,
      sortOrder: city.sortOrder,
      deliveryFee: city.deliveryFee,
      useFixedDeliveryFee: city.useFixedDeliveryFee,
      latitude: city.latitude,
      longitude: city.longitude,
      serviceRadiusKm: city.serviceRadiusKm
    }).subscribe({
      next: () => this.message.set('City updated.'),
      error: () => this.error.set('Could not update the city.')
    });
  }

  removeCity(city: City): void {
    if (!confirm(`Remove ${city.name.en}?`)) return;
    this.citiesApi.remove(city.id).subscribe({
      next: () => this.cities.update(items => items.filter(item => item.id !== city.id)),
      error: () => this.error.set('The city could not be removed. It may be in use.')
    });
  }

  loadWeeks(): void {
    this.api.weeks(8).subscribe({
      next: weeks => {
        this.weeks.set(weeks);
        this.weekInputs = Object.fromEntries(weeks.map(week => [week.weekStart, week.isCustom ? week.limit : null]));
      },
      error: () => this.error.set('Could not load weekly capacity.'),
    });
  }

  saveWeek(week: WeekCapacity): void {
    const value = this.weekInputs[week.weekStart];
    if (value === null || value === undefined || (value as unknown) === '') {
      this.resetWeek(week);
      return;
    }
    if (!this.isWholeNumber(value, 1000000)) {
      this.error.set('A week limit must be a whole number of 0 or more (0 means no limit).');
      return;
    }
    this.api.setWeek(week.weekStart, value).subscribe({
      next: () => {
        this.error.set('');
        this.message.set(`Capacity for the week of ${this.formatDay(week.weekStart)} set to ${value === 0 ? 'no limit' : value + ' products'}.`);
        this.loadWeeks();
      },
      error: () => this.error.set('Could not save that week\'s capacity.'),
    });
  }

  resetWeek(week: WeekCapacity): void {
    this.api.setWeek(week.weekStart, null).subscribe({
      next: () => {
        this.error.set('');
        this.message.set(`The week of ${this.formatDay(week.weekStart)} now uses the default weekly limit.`);
        this.loadWeeks();
      },
      error: () => this.error.set('Could not reset that week\'s capacity.'),
    });
  }

  formatDay(date: string): string {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  weekPercent(week: WeekCapacity): number {
    return week.limit > 0 ? Math.min(100, Math.round((week.usedUnits / week.limit) * 100)) : 0;
  }

  private isWholeNumber(value: unknown, max: number): boolean {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
  }

  loadMonth(range: DateRange): void {
    this.api.closedDays(range.from, range.to).subscribe({
      next: days => this.closed.update(current => {
        const next = new Set([...current].filter(date => date < range.from || date > range.to));
        days.forEach(date => next.add(date));
        return next;
      }),
      error: () => this.error.set('Could not load unavailable dates for this month.'),
    });
  }

  toggleDay(date: string): void {
    const close = !this.closed().has(date);
    this.markClosed(date, close);
    this.error.set('');
    this.api.setClosed(date, close).subscribe({
      next: () => {
        this.message.set(close ? `Closed ${date} for delivery.` : `Reopened ${date} for delivery.`);
        this.loadWeeks();
      },
      error: () => {
        this.markClosed(date, !close);
        this.error.set('That change was not saved. The date was restored.');
      },
    });
  }

  private markClosed(date: string, closed: boolean): void {
    this.closed.update(current => {
      const next = new Set(current);
      if (closed) next.add(date);
      else next.delete(date);
      return next;
    });
  }
}
