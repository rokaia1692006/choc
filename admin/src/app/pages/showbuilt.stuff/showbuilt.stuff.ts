import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';
import { ErrorLine } from '../../shared/components/error-line/error-line';
import { MoneyPipe } from '../../shared/pipes/money-pipe';

@Component({
  selector: 'app-showbuilt.stuff',
  imports: [RouterLink, ErrorLine, MoneyPipe],
  templateUrl: './showbuilt.stuff.html',
  styleUrl: './showbuilt.stuff.css',
})
export class ShowbuiltStuff implements OnInit {
  private api = inject(ProductService);
  products = signal<Product[]>([]);
  error = signal('');

  ngOnInit() { this.load(); }

  load() {
    this.api.list().subscribe({
      next: products => this.products.set(products.filter(product => product.type === 'bonbon' || product.type === 'bar')),
      error: () => this.error.set('Could not load the products.'),
    });
  }

  remove(p: Product) {
    if (!confirm(`Delete ${p.name.en}?`)) return;
    this.api.remove(p.id).subscribe({
      next: () => this.load(),
      error: e => this.error.set(e.error?.message ?? 'Could not delete the product.'),
    });
  }
}
