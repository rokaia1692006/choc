import { Injectable, signal, computed, PLATFORM_ID, inject, effect } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Product } from '../models/products';
import type { BoxSelection } from '@contracts/order';
 
export interface CartItem {
  cartItemId: string; 
  product: Product;
  quantity: number;
  selection: BoxSelection[];
}

interface CachedCart {
  items: CartItem[];
  expiry: number;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);
  private readonly CACHE_KEY = 'choooc_cart';
  private readonly EXPIRY_MS = 2 * 24 * 60 * 60 * 1000; 

  private items = signal<CartItem[]>(this.loadFromStorage());

  cartItems = computed(() => this.items());
  cartCount = computed(() => this.items().reduce((sum, i) => sum + i.quantity, 0));
  cartTotal = computed(() => this.items().reduce((sum, i) => sum + i.product.price * i.quantity, 0));

  constructor() {
    effect(() => {
      this.saveToStorage(this.items());
    });
  }

  private loadFromStorage(): CartItem[] {
    if (!this.isBrowser) return [];
    try {
      const raw = localStorage.getItem(this.CACHE_KEY);
      if (!raw) return [];
      const cached: CachedCart = JSON.parse(raw);
      if (Date.now() > cached.expiry) {
        localStorage.removeItem(this.CACHE_KEY);
        return [];
      }
      return cached.items.map(item => ({
        ...item,
        selection: item.selection ?? [],
      })) as CartItem[];
    } catch {
      return [];
    }
  }

  private saveToStorage(items: CartItem[]) {
    if (!this.isBrowser) return;
    try {
      const cached: CachedCart = {
        items,
        expiry: Date.now() + this.EXPIRY_MS
      };
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(cached));
    } catch {}
  }

  /** How many of this product are in the cart, across all its lines (plain, flavours, box choices). */
  quantityOf(productId: string | number): number {
    const id = String(productId);
    return this.items().filter(i => String(i.product.id) === id).reduce((sum, i) => sum + i.quantity, 0);
  }

  /** How many more of this product can be added; Infinity when the shop doesn't track its stock. */
  remainingStock(product: Product): number {
    if (product.stockLeft == null) return Infinity;
    return Math.max(0, product.stockLeft - this.quantityOf(product.id));
  }

  /** Adds one; returns false (and changes nothing) when no stock is left for it. */
  addToCart(product: Product, selection: BoxSelection[] = []): boolean {
    if (this.remainingStock(product) <= 0) return false;
    const current = this.items();

    const targetCartId = `${product.id}-${product.name.replace(/\s+/g, '')}`;

    const existing = current.find(i => i.cartItemId === targetCartId);
    if (existing) {
      this.items.set(current.map(i =>
        i.cartItemId === targetCartId
          ? { ...i, quantity: i.quantity + 1, selection: existing.selection?.length ? existing.selection : selection }
          : i
      ));
    } else {
      this.items.set([...current, { cartItemId: targetCartId, product, quantity: 1, selection }]);
    }
    return true;
  }

  removeFromCart(cartItemId: string) {
    this.items.set(this.items().filter(i => i.cartItemId !== cartItemId));
  }

  updateQuantity(cartItemId: string, quantity: number) {
    if (quantity <= 0) {
      this.removeFromCart(cartItemId);
      return;
    }
    const line = this.items().find(i => i.cartItemId === cartItemId);
    if (!line) return;
    if (quantity > line.quantity) {
      // Never more than the stock left: what's in other lines of the same product counts too.
      quantity = Math.min(quantity, line.quantity + this.remainingStock(line.product));
      if (quantity === line.quantity) return;
    }
    this.items.set(this.items().map(i =>
      i.cartItemId === cartItemId ? { ...i, quantity } : i
    ));
  }

  clearCart() {
    this.items.set([]);
    if (this.isBrowser) localStorage.removeItem(this.CACHE_KEY);
  }

  getitems() {
    return this.items();
  }
}