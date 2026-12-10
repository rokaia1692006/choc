globalThis.CHOOC_API_URL ??= `${location.origin}/api`;
globalThis.CHOOC_MEDIA_URL ??= ['localhost', '127.0.0.1'].includes(location.hostname)
	? 'http://localhost:5297'
	: new URL(globalThis.CHOOC_API_URL).origin;