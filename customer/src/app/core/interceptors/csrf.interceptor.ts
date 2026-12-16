import { HttpInterceptorFn } from '@angular/common/http';
import { API_URL } from '../api.config';

export const csrfInterceptor: HttpInterceptorFn = (req, next) =>
  req.url.startsWith(API_URL) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
    ? next(req.clone({ setHeaders: { 'X-Requested-With': 'choc-web' } }))
    : next(req);