const runtimeKey = (globalThis as { CHOOC_TURNSTILE_SITE_KEY?: string }).CHOOC_TURNSTILE_SITE_KEY;
const isLocal = typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);

export const TURNSTILE_SITE_KEY = runtimeKey ?? (isLocal ? '1x00000000000000000000AA' : '');