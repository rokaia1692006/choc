export interface ApiProxyEnv {
  API_ORIGIN?: string;
}

export interface PagesRequestContext {
  request: Request;
  env: ApiProxyEnv;
}

const DEFAULT_API_ORIGIN = 'https://choc-demo-api-production-0a79ba06.up.railway.app';

export async function proxyApiRequest(request: Request, env: ApiProxyEnv): Promise<Response> {
  let apiOrigin: URL;
  try {
    apiOrigin = new URL(env.API_ORIGIN || DEFAULT_API_ORIGIN);
  } catch {
    return unavailable(503);
  }

  const isLocalHttp = apiOrigin.protocol === 'http:'
    && ['localhost', '127.0.0.1'].includes(apiOrigin.hostname);
  if ((apiOrigin.protocol !== 'https:' && !isLocalHttp)
    || apiOrigin.username
    || apiOrigin.password
    || apiOrigin.pathname !== '/'
    || apiOrigin.search
    || apiOrigin.hash) {
    return unavailable(503);
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL('/', apiOrigin.origin);
  upstreamUrl.pathname = incomingUrl.pathname;
  upstreamUrl.search = incomingUrl.search;
  const requestHeaders = new Headers(request.headers);
  for (const header of ['host', 'origin', 'forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto']) {
    requestHeaders.delete(header);
  }

  try {
    const upstreamRequest = new Request(upstreamUrl, {
      method: request.method,
      headers: requestHeaders,
      body: request.body,
      redirect: 'manual',
    });
    const upstreamResponse = await fetch(upstreamRequest);
    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set('Cache-Control', 'no-store');
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch {
    return unavailable(502);
  }
}

function unavailable(status: number): Response {
  return new Response('The demo API is unavailable.', {
    status,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
  });
}