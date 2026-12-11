globalThis.CHOOC_API_URL ??= `${location.origin}/api`;
globalThis.CHOOC_MEDIA_URL ??= ['localhost', '127.0.0.1'].includes(location.hostname)
	? 'http://localhost:5297'
	: 'https://choc-demo-api-production-0a79ba06.up.railway.app';