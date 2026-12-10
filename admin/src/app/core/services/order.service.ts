import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { API_URL } from '../api.config';
import { DeliveryOrder, Order, OrderStatus, Paged } from '../models/order.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);
  private url = `${API_URL}/admin/orders`;
  list(status?: OrderStatus | 'active' | '', page = 1, pageSize = 20) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    return this.http.get<Paged<Order>>(this.url, { params });
  }
  listForDelivery(status?: OrderStatus | 'active' | '', page = 1, pageSize = 20) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    return this.http.get<Paged<DeliveryOrder>>(`${this.url}/delivery`, { params });
  }
  setStatus(id: string, status: OrderStatus) {
    return this.http.patch<Order>(`${this.url}/${id}/status`, { status });
  }
  delete(id: string) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
