import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth';
import { OrderService } from '../../core/services/order-service';
import { Order, OrderLine } from '../../core/models/order';
import { CurrencyService } from '../../core/services/currency';
import { LanguageService, Translations } from '../../core/services/language';
import { LanguagesPipe } from '../../shared/pipes/languages-pipe';
import { CurrencyPipe } from '../../shared/pipes/currency-pipe';
import { LocalizedText, pick } from '@contracts/Localized';
import  {Error} from '../../shared/components/error/error';
@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule, RouterModule, LanguagesPipe, CurrencyPipe,Error],
  templateUrl: './orders.html',
  styleUrl: './orders.css',
})
export class Orders implements OnInit {
  auth = inject(AuthService);
  orderService = inject(OrderService);
  currency = inject(CurrencyService);
  lang = inject(LanguageService);

  orders = signal<Order[]>([]);
  cancellingId = signal<string | null>(null);
  cancelError = signal('');
  loading = signal(false);
  retryingId = signal<string | null>(null);

  ngOnInit() {
    this.loadOrders();
  }

  loadOrders() {
    this.loading.set(true);
    this.orderService.getMyOrders().pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: orders => this.orders.set(
        [...orders].sort((a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime())
      ),
      error: () => this.cancelError.set(this.lang.isArabic() ? 'تعذر تحميل الطلبات.' : 'Could not load orders.'),
    });
  }

  canCancel(order: Order): boolean {
    return order.status === 'pending';
  }

  cancelOrder(orderId: string) {
    this.cancelError.set('');
    this.cancellingId.set(orderId);
    this.orderService.cancelOrder(orderId).pipe(
      finalize(() => this.cancellingId.set(null))
    ).subscribe({
      next: () => this.loadOrders(),
      error: () => this.cancelError.set(
        this.lang.isArabic() ? 'لم يعد بالإمكان إلغاء هذا الطلب.' : 'This order can no longer be cancelled.'
      ),
    });
  }

  retryPayment(orderId: string) {
    this.cancelError.set('');
    this.retryingId.set(orderId);
    this.orderService.retryPayment(orderId).pipe(finalize(() => this.retryingId.set(null))).subscribe({
      next: response => {
        if (response.paymentUrl) window.location.href = response.paymentUrl;
        else this.loadOrders();
      },
      error: () => this.cancelError.set(this.lang.isArabic() ? 'تعذر بدء الدفع. حاول مرة أخرى لاحقاً.' : 'Could not start payment. Please try again later.'),
    });
  }

  statusLabel(status: string): string {
    const map: Record<string, keyof Translations> = {
      pending: 'statusPending',
      accepted: 'statusAccepted',
      preparing: 'statusPreparing',
      out_for_delivery: 'statusOutForDelivery',
      done: 'statusDone',
      delivered: 'statusDelivered',
      cancelled: 'statusCancelled',
    };
    const key = map[status];
    return key ? this.lang.t()[key] : status;
  }

  paymentLabel(status: string): string {
    const labels: Record<string, [string, string]> = {
      unpaid: ['Not paid yet', 'لم يتم الدفع بعد'],
      pending: ['Awaiting Paymob confirmation', 'بانتظار تأكيد باي موب'],
      paid: ['Paid', 'تم الدفع'],
      failed: ['Payment failed', 'فشل الدفع'],
      refunded: ['Refunded', 'تم رد المبلغ'],
    };
    const label = labels[status] ?? [status, status];
    return this.lang.isArabic() ? label[1] : label[0];
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString(
      this.lang.current() === 'ar' ? 'ar-EG' : 'en-GB',
      { day: 'numeric', month: 'long', year: 'numeric' }
    );
  }

  localize(text: LocalizedText | undefined): string {
    return pick(text, this.lang.isArabic() ? 'ar' : 'en');
  }

  displayItemName(item: OrderLine): string {
    return this.localize(item.name);
  }
}