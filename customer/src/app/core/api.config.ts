type RuntimeConfig = typeof globalThis & { CHOOC_API_URL?: string; CHOOC_MEDIA_URL?: string };

const browserLocation = typeof location === 'undefined' ? null : location;
const sameOriginApi = browserLocation ? `${browserLocation.origin}/api` : 'http://localhost:5297/api';

export const API_URL = (globalThis as RuntimeConfig).CHOOC_API_URL ?? sameOriginApi;
export const MEDIA_URL = (globalThis as RuntimeConfig).CHOOC_MEDIA_URL ?? new URL(API_URL).origin;
export const SHOW_LOCAL_VERIFICATION_CODE = ['localhost', '127.0.0.1'].includes(new URL(API_URL).hostname);