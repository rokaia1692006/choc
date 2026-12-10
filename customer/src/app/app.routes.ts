import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { guestGuard } from './core/guards/guest-guard';
import { cartGuardGuard } from './core/guards/cart-guard-guard';
export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then(m => m.HomeComponent), pathMatch: 'full' },
{ path: 'home', redirectTo: '', pathMatch: 'full' },
  { path: 'shop', loadComponent: () => import('./pages/products/products').then(m => m.Products) },
  { path: 'product/:id', loadComponent: () => import('./pages/product-detail/product-detail').then(m => m.ProductDetail) },
  { path: 'cart', loadComponent: () => import('./pages/cart/cart').then(m => m.Cart) },
  { path: 'checkout', loadComponent: () => import('./pages/checkout/checkout').then(m => m.Checkout), canActivate: [cartGuardGuard] },
  { path: 'login', loadComponent: () => import('./pages/login/login').then(m => m.Login), canActivate: [guestGuard] },
  { path: 'register', loadComponent: () => import('./pages/register/register').then(m => m.Register), canActivate: [guestGuard] },
  { path: 'profile', loadComponent: () => import('./pages/profile/profile').then(m => m.Profile), canActivate: [authGuard] },
  { path: 'forgetpass', loadComponent: () => import('./pages/forget-pass-page/forget-pass-page').then(m => m.ForgetPassPage) },
  { path: 'orders', loadComponent: () => import('./pages/orders/orders').then(m => m.Orders), canActivate: [authGuard] },
  { path: 'delete', loadComponent: () => import('./pages/delete/delete').then(m => m.Delete), canActivate: [authGuard] },
  { path: 'order-receipt', loadComponent: () => import('./pages/order-recipt/order-recipt').then(m => m.OrderRecipt), canActivate: [guestGuard] },
{ path: '**', redirectTo: '' }
];