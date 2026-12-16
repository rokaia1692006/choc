import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../api.config';

export interface MapConfig {
  accessToken: string | null;
  style: string;
  country: string | null;
}

export interface MapPlace {
  id: string;
  name: string;
  fullAddress: string;
  streetAddress: string;
  locality: string;
  latitude: number;
  longitude: number;
}

const GEOCODE_URL = 'https://api.mapbox.com/search/geocode/v6';
// Search Box also returns landmarks (malls, schools, hospitals), which is how many people describe an address in Egypt.
const SEARCHBOX_URL = 'https://api.mapbox.com/search/searchbox/v1';

@Injectable({ providedIn: 'root' })
export class MapboxService {
  private http = inject(HttpClient);
  private configPromise?: Promise<MapConfig>;

  config(): Promise<MapConfig> {
    this.configPromise ??= firstValueFrom(this.http.get<MapConfig>(`${API_URL}/maps/config`))
      .catch(error => {
        this.configPromise = undefined;
        throw error;
      });
    return this.configPromise;
  }

  tileUrl(config: MapConfig): string {
    return `https://api.mapbox.com/styles/v1/${config.style}/tiles/512/{z}/{x}/{y}@2x?access_token=${encodeURIComponent(config.accessToken ?? '')}`;
  }

  readonly attribution =
    '© <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener">Mapbox</a> '
    + '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> '
    + '<strong><a href="https://www.mapbox.com/map-feedback/" target="_blank" rel="noopener">Improve this map</a></strong>';

  /**
   * Finds areas, streets, addresses and landmarks. Uses Search Box first; if it fails or finds nothing,
   * falls back to the Geocoding API (areas and streets only), so a customer is never left with an empty list
   * when either service can help.
   */
  async search(query: string, language: 'ar' | 'en', near?: { latitude: number; longitude: number }, signal?: AbortSignal): Promise<MapPlace[]> {
    const config = await this.config();
    const q = query.trim();
    if (!config.accessToken || !q) return [];
    const params = (types: string) => {
      const result = new URLSearchParams({ q, access_token: config.accessToken!, language, limit: '6', types });
      if (config.country) result.set('country', config.country);
      if (near) result.set('proximity', `${near.longitude},${near.latitude}`);
      return result;
    };

    try {
      const places = await this.request(`${SEARCHBOX_URL}/forward?${params('poi,address,street,neighborhood,locality,district,place')}`, signal);
      if (places.length > 0) return places;
    } catch (error) {
      if (signal?.aborted) throw error;
      console.warn('Mapbox Search Box failed, falling back to geocoding:', error);
    }

    const geocodeParams = params('address,street,neighborhood,locality,district,place');
    geocodeParams.set('autocomplete', 'true');
    return this.request(`${GEOCODE_URL}/forward?${geocodeParams}`, signal);
  }

  async reverse(latitude: number, longitude: number, language: 'ar' | 'en', types = 'address,street,neighborhood,locality,place'): Promise<MapPlace | null> {
    const config = await this.config();
    if (!config.accessToken) return null;
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      access_token: config.accessToken,
      language,
      limit: '1',
      types,
    });
    return (await this.request(`${GEOCODE_URL}/reverse?${params}`))[0] ?? null;
  }

  private async request(url: string, signal?: AbortSignal): Promise<MapPlace[]> {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal });
    if (!response.ok) throw new Error(`Mapbox geocoding failed (${response.status})`);
    const data = await response.json();
    return ((data.features ?? []) as MapboxFeature[]).map(feature => this.toPlace(feature));
  }

  private toPlace(feature: MapboxFeature): MapPlace {
    const p = feature.properties ?? {};
    const ctx = p.context ?? {};
    const house = ctx.address?.address_number ?? '';
    const street = ctx.address?.street_name ?? ctx.street?.name ?? (p.feature_type === 'street' ? p.name : '') ?? '';
    const [longitude, latitude] = feature.geometry?.coordinates ?? [p.coordinates?.longitude ?? 0, p.coordinates?.latitude ?? 0];
    return {
      id: p.mapbox_id ?? feature.id ?? `${latitude},${longitude}`,
      name: p.name ?? '',
      fullAddress: p.full_address ?? [p.name, p.place_formatted].filter(Boolean).join(', '),
      streetAddress: [house, street].filter(Boolean).join(' ').trim(),
      locality: ctx.place?.name ?? ctx.locality?.name ?? ctx.district?.name ?? ctx.region?.name ?? '',
      latitude,
      longitude,
    };
  }
}

interface MapboxFeature {
  id?: string;
  geometry?: { coordinates: [number, number] };
  properties?: {
    mapbox_id?: string;
    feature_type?: string;
    name?: string;
    full_address?: string;
    place_formatted?: string;
    coordinates?: { latitude: number; longitude: number };
    context?: Partial<Record<'address' | 'street' | 'neighborhood' | 'locality' | 'place' | 'district' | 'region', {
      name?: string; address_number?: string; street_name?: string;
    }>>;
  };
}
