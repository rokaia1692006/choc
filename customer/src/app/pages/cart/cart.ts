import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { CartService } from '../../core/services/cart';
import { VariantPicker } from '../../shared/components/variant-picker/variant-picker'; // Import your modal component
import { CartItem } from '../../core/services/cart';
import { Product } from '../../core/models/products';
import { LanguageService } from '../../core/services/language';
import { LanguagesPipe } from '../../shared/pipes/languages-pipe';
import { CurrencyPipe } from '../../shared/pipes/currency-pipe';
import {inject} from '@angular/core';
import { CategoryService } from '../../core/services/category';
import { Router } from '@angular/router';
@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterModule, VariantPicker, LanguagesPipe, CurrencyPipe],
  templateUrl: './cart.html',
  styleUrl: './cart.css'
})
export class Cart implements OnInit {
  activeProductForModal: Product | null = null;
  pendingBoxRepeat: CartItem | null = null;
  lang = inject(LanguageService);
categoryService = inject(CategoryService); 

  constructor(public cartService: CartService, private router: Router) {}
  ngOnInit() {
    this.categoryService.load();
  }
 displayName(product: any): string {
  if (product.isCustomVariant) {
    return this.lang.isArabic() && product.nameAr ? product.nameAr : product.name;
  }
  return this.lang.isArabic() && product.nameAr ? product.nameAr : product.name;
}
displayCategory(product: Product): string {
  const firstId = product.categoryIds?.[0];
  const cat = firstId != null ? this.categoryService.getById(firstId) : undefined;
  if (!cat) return product.category ?? '';
  return this.lang.isArabic() ? cat.nameAr : cat.name;
}
increment(item: any) {
  if (this.cartService.remainingStock(item.product) <= 0) return;
  if (item.product.mixedBox) {
    this.pendingBoxRepeat = item;
  } else if (item.product.variants?.length) {
    this.openVariantPickerFromCart(item.product);
  } else {
    this.cartService.updateQuantity(item.cartItemId, item.quantity + 1);
  }
}

repeatBoxChoices() {
  if (!this.pendingBoxRepeat) return;
  this.cartService.addToCart(this.pendingBoxRepeat.product);
  this.pendingBoxRepeat = null;
}

customizeAnotherBox() {
  if (!this.pendingBoxRepeat) return;
  const productId = this.pendingBoxRepeat.product.id;
  this.pendingBoxRepeat = null;
  this.router.navigate(['/product', productId], { queryParams: { from: 'cart' } });
}

closeBoxRepeatPrompt() {
  this.pendingBoxRepeat = null;
}

  decrement(cartItemId: string, qty: number) {
    this.cartService.updateQuantity(cartItemId, qty - 1);
  }
openVariantPickerFromCart(product: any) {
  const baseProduct: Product = {
    ...product,
    name: product.baseNameEn || product.name.split(/\s*[\(\-]/)[0].trim(),
    nameAr: product.baseNameAr || (product.nameAr ? product.nameAr.split(/\s*[\(\-]/)[0].trim() : undefined)
  };
  this.activeProductForModal = baseProduct;
}
closeModal() {
    this.activeProductForModal = null;
  }
}