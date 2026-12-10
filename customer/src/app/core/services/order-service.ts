import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { Order, PlaceOrderRequest, PlaceOrderResponse , OrderStatus, CartLineRequest, DeliveryAvailability, PaymentMethods } from '../models/order';
@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);
  private readonly ordersUrl = `${API_URL}/orders`;

  getMyOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${this.ordersUrl}/mine`, { withCredentials: true });
  }

  getReceipt(id: string, phone: string): Observable<Order> {
    const params = new HttpParams().set('phone', phone);
    return this.http.get<Order>(`${this.ordersUrl}/${encodeURIComponent(id)}/receipt`, { params });
  }

  placeOrder(request: PlaceOrderRequest, idempotencyKey: string): Observable<PlaceOrderResponse> {
    return this.http.post<PlaceOrderResponse>(this.ordersUrl, request, {
      withCredentials: true,
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  getAvailability(request: {
    lines: CartLineRequest[];
    city?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }): Observable<any> {
    return this.http.post<any>(`${API_URL}/delivery/availability`, request);
  }
  getPaymentMethods(): Observable<PaymentMethods> {
    return this.http.get<PaymentMethods>(`${API_URL}/payments/paymob/methods`);
  }
  retryPayment(orderId: string): Observable<PlaceOrderResponse> {
    return this.http.post<PlaceOrderResponse>(`${this.ordersUrl}/${encodeURIComponent(orderId)}/payment`, {}, { withCredentials: true });
  }
  cancelOrder(orderId: string): Observable<Order> {
    return this.http.delete<Order>(`${this.ordersUrl}/${encodeURIComponent(orderId)}`, { withCredentials: true });
  }

  getBlockedDates(from: string, to: string): Observable<string[]> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<string[]>(`${API_URL}/delivery/blocked-dates`, { params });
  }

  getMinDeliveryDate(): string {
    const date = new Date();
    date.setDate(date.getDate() + 2);
    return date.toISOString().split('T')[0];
  }

  isDateValid(dateStr: string): boolean {
    return Boolean(dateStr) && new Date(dateStr) >= new Date(this.getMinDeliveryDate());
  }
}