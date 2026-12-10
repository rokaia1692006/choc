import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { OrderService } from '../../core/services/order.service';
import { DeliveryOrder, DeliveryOrderLine, Order, OrderLine, OrderStatus } from '../../core/models/order.model';
import { AuthService } from '../../core/services/auth.service';

@Component({ selector: 'app-orders', imports: [CurrencyPipe, DatePipe], templateUrl: './orders.html', styleUrl: './orders.css' })
export class Orders implements OnInit, OnDestroy {
  private svc = inject(OrderService);
  private auth = inject(AuthService);
  orders = signal<(Order | DeliveryOrder)[]>([]);
  printOrders = signal<(Order | DeliveryOrder)[]>([]);
  printing = signal(false);
  loadingPrint = signal(false);
  filter = signal<OrderStatus | ''>('');
  page = signal(1);
  total = signal(0);
  error = signal('');
  statuses: OrderStatus[] = ['pending', 'accepted', 'preparing', 'out_for_delivery', 'done', 'cancelled'];
  selected = signal<(Order | DeliveryOrder) | null>(null);
  private readonly afterPrint = () => this.finishPrinting();

  ngOnInit() {
    window.addEventListener('afterprint', this.afterPrint);
    this.load();
  }
  ngOnDestroy() { window.removeEventListener('afterprint', this.afterPrint); }
  isDeliveryStaff(): boolean { return this.auth.user()?.role === 'DeliveryStaff'; }
  load() {
    if (this.isDeliveryStaff()) {
      this.svc.listForDelivery(this.filter(), this.page()).subscribe({
        next: result => { this.error.set(''); this.orders.set(result.items); this.total.set(result.total); },
        error: error => this.reportLoadError(error),
      });
    } else {
      this.svc.list(this.filter(), this.page()).subscribe({
        next: result => { this.error.set(''); this.orders.set(result.items); this.total.set(result.total); },
        error: error => this.reportLoadError(error),
      });
    }
  }

  private reportLoadError(error: HttpErrorResponse): void {
    this.error.set(error.status === 0
      ? 'Could not reach the orders service. Check the API connection.'
      : error.status === 401
        ? 'Your session expired. Sign in again.'
        : error.status === 403
          ? 'Your account is not authorized to view these orders.'
          : `Could not load orders (HTTP ${error.status}).`);
  }
  setFilter(v: string) { this.filter.set(v as OrderStatus | ''); this.page.set(1); this.load(); }
  previousPage(): void { if (this.page() > 1) { this.page.update(value => value - 1); this.load(); } }
  nextPage(): void { if (this.page() * 20 < this.total()) { this.page.update(value => value + 1); this.load(); } }
  pageCount(): number { return Math.max(1, Math.ceil(this.total() / 20)); }
  change(o: Order | DeliveryOrder, v: string) {
    if (this.isDeliveryStaff() || !('total' in o)) return;
    if (v === o.status) return;
    const status = v as OrderStatus;
    if (status === 'cancelled' && !confirm(`Cancel order ${o.id}?`)) { this.load(); return; }
    this.svc.setStatus(o.id, status).subscribe({
      next: u => this.orders.update(list => list.map(x => (x.id === u.id ? u : x))),
      error: () => { this.error.set('Could not update the order.'); this.load(); },
    });
  }

  canDelete(order: Order | DeliveryOrder): boolean {
    return !this.isDeliveryStaff() && (order.status === 'done' || order.status === 'cancelled');
  }

  delete(order: Order | DeliveryOrder): void {
    if (!this.canDelete(order) || !confirm(`Permanently delete order #${order.orderNumber}? This cannot be undone.`)) return;
    this.svc.delete(order.id).subscribe({
      next: () => {
        this.orders.update(items => items.filter(item => item.id !== order.id));
        this.total.update(value => Math.max(0, value - 1));
        if (this.selected()?.id === order.id) this.closeDetails();
        this.error.set('');
      },
      error: () => this.error.set('Could not delete the order. Only completed or cancelled orders can be deleted.'),
    });
  }

  nextStatuses(order: Order | DeliveryOrder): OrderStatus[] {
    switch (order.status) {
      case 'pending': return ['accepted', 'cancelled'];
      case 'accepted': return ['preparing', 'cancelled'];
      case 'preparing': return ['out_for_delivery', 'cancelled'];
      case 'out_for_delivery': return ['done'];
      default: return [];
    }
  }

  lastActor(order: Order | DeliveryOrder): string {
    if (!('statusChanges' in order)) return '';
    return order.statusChanges?.at(-1)?.actorName ?? '';
  }

  lineTotal(line: OrderLine | DeliveryOrderLine): number | null {
    return 'unitPrice' in line ? line.unitPrice * line.quantity : null;
  }

  statusLabel(status: OrderStatus): string {
    const labels: Record<OrderStatus, string> = {
      pending: 'Pending',
      accepted: 'Accepted',
      preparing: 'Preparing',
      out_for_delivery: 'Out for delivery',
      done: 'Done',
      delivered: 'Delivered (legacy)',
      cancelled: 'Cancelled',
    };
    return labels[status];
  }

  openDetails(order: Order | DeliveryOrder): void { this.selected.set(order); }
  closeDetails(): void { this.selected.set(null); }

  googleMapsUrl(order: Order | DeliveryOrder): string {
    if (order.deliveryLatitude != null && order.deliveryLongitude != null) {
      return `https://www.google.com/maps/search/?api=1&query=${order.deliveryLatitude},${order.deliveryLongitude}`;
    }
    const address = [order.address, order.apartment, order.city].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }

  printOne(order: Order | DeliveryOrder): void {
    this.printOrders.set([order]);
    this.printing.set(true);
    requestAnimationFrame(() => window.print());
  }

  async printAllActive(): Promise<void> {
    if (this.loadingPrint() || this.printing()) return;
    this.error.set('');
    this.loadingPrint.set(true);
    try {
      const deliveryOnly = this.isDeliveryStaff();
      const pageSize = 100;
      const firstPage = deliveryOnly
        ? await firstValueFrom(this.svc.listForDelivery('active', 1, pageSize))
        : await firstValueFrom(this.svc.list('active', 1, pageSize));
      const orders: (Order | DeliveryOrder)[] = [...firstPage.items];
      for (let page = 2; page <= Math.ceil(firstPage.total / pageSize); page++) {
        const result = deliveryOnly
          ? await firstValueFrom(this.svc.listForDelivery('active', page, pageSize))
          : await firstValueFrom(this.svc.list('active', page, pageSize));
        orders.push(...result.items);
      }
      if (orders.length === 0) {
        this.error.set('There are no active orders to print.');
        this.loadingPrint.set(false);
        return;
      }
      this.printOrders.set(orders);
      this.loadingPrint.set(false);
      this.printing.set(true);
      requestAnimationFrame(() => window.print());
    } catch {
      this.loadingPrint.set(false);
      this.error.set('Could not load every active order for printing. No partial print was started.');
    }
  }

  finishPrinting(): void {
    this.printing.set(false);
    this.printOrders.set([]);
  }
}
