globalThis.CHOOC_API_URL ??= `${location.origin}/api`;
globalThis.CHOOC_MEDIA_URL ??= ['localhost', '127.0.0.1'].includes(location.hostname)
	? 'http://localhost:5297'
	: 'https://choc-demo-api-production-0a79ba06.up.railway.app';
// Cloudflare Turnstile SITE key (public, safe in client JS -- the matching SECRET key lives only in the
// API's Turnstile__SecretKey). Replace this with the real production site key before going live; leaving it
// empty disables registration/account-creation captchas (they show "CAPTCHA is unavailable").
globalThis.CHOOC_TURNSTILE_SITE_KEY ??= '';