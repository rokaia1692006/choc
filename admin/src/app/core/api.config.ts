
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { apiInterceptor } from './interceptors/api.interceptors';
type RuntimeConfig = typeof globalThis & { CHOOC_API_URL?: string; CHOOC_MEDIA_URL?: string };

const browserLocation = typeof location === 'undefined' ? null : location;
const sameOriginApi = browserLocation ? `${browserLocation.origin}/api` : 'http://localhost:5297/api';

export const API_URL = (globalThis as RuntimeConfig).CHOOC_API_URL ?? sameOriginApi;
export const MEDIA_URL = (globalThis as RuntimeConfig).CHOOC_MEDIA_URL ?? new URL(API_URL).origin;

export function mediaUrl(value: string | null | undefined): string {
	if (!value) return '';
	try {
		return new URL(value, MEDIA_URL).href;
	} catch {
		return value;
	}
}
providers: [
provideHttpClient(withInterceptors([apiInterceptor])),
]