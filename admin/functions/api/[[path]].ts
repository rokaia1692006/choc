import { proxyApiRequest, type PagesRequestContext } from '../_shared/api-proxy';

export const onRequest = ({ request, env }: PagesRequestContext) => proxyApiRequest(request, env);