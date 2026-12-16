const runtimeKey = (globalThis as { CHOOC_TURNSTILE_SITE_KEY?: string }).CHOOC_TURNSTILE_SITE_KEY;

// `||` (not `??`): config.js ships an empty string, which must fall back instead of disabling the captcha.
// The fallback is Cloudflare's always-pass TEST site key (it only verifies against the API's TEST secret).
// Put the real site key in public/config.js (and the matching secret in the API's Turnstile__SecretKey) for production.
export const TURNSTILE_SITE_KEY = runtimeKey || '1x00000000000000000000AA';
