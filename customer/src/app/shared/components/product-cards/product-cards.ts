import { Component, ElementRef, HostListener, Input, OnChanges, SimpleChanges, ViewChild, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { CARD_STATE_MESSAGE, cardButtonHtml, cardCustomizationDocument } from '@contracts/card-customization';
import { Product, isProductAvailableNow, productAvailabilityMessage } from '../../../core/models/products';
import { CartService } from '../../../core/services/cart';
import { CurrencyService } from '../../../core/services/currency';
import { LanguageService ,Translations} from '../../../core/services/language';
import { ThemeService } from '../../../core/services/themechange';
import { CurrencyPipe } from '../../pipes/currency-pipe';
import { LanguagesPipe } from '../../pipes/languages-pipe';
@Component({
  selector: 'app-product-cards',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, LanguagesPipe],
  templateUrl: './product-cards.html',
  styleUrl: './product-cards.css'
})
export class ProductCards implements OnChanges {
  @Input() product!: Product;
  @ViewChild('customizationFrame') private customizationFrame?: ElementRef<HTMLIFrameElement>;
  private sanitizer = inject(DomSanitizer);
  private customizationPreviewKey: string | null = null;
  /** Current button/quantity markup; sent into the iframe instead of rebuilding it, so clicks don't make the card flash. */
  private customizationButtonHtml = '';
  cardCustomizationPreview: SafeHtml | null = null;
currency = inject(CurrencyService);
lang = inject(LanguageService);
theme = inject(ThemeService);
  constructor(private cart: CartService, private router: Router) {
    effect(() => {
      this.currency.current();
      this.lang.current();
      this.theme.isDark();
      this.cart.cartItems();
      if (this.product) this.refreshCardCustomizationPreview();
    });
  }

  get isAvailable(): boolean {
    return isProductAvailableNow(this.product);
  }

  /** Available and the cart doesn't already hold all the stock that's left. */
  get canAddMore(): boolean {
    return this.isAvailable && this.cart.remainingStock(this.product) > 0;
  }

  get availabilityMessage(): string | null {
    return productAvailabilityMessage(this.product, this.lang.isArabic());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product']) this.refreshCardCustomizationPreview();
  }

  private refreshCardCustomizationPreview(): void {
    const customization = this.product.cardCustomization;
    if (!customization?.isActive) {
      if (this.cardCustomizationPreview !== null) this.cardCustomizationPreview = null;
      this.customizationPreviewKey = null;
      return;
    }
    const values = {
      image: this.product.image,
      name: this.displayName,
      description: this.displayDescription,
      price: (this.product.mixedBox?.pricedBySelection ? (this.lang.isArabic() ? 'من ' : 'From ') : '') + this.currency.format(this.product.price),
      badge: this.displayBadge,
      button: this.isAvailable
        ? (this.product.variants?.length || this.product.mixedBox ? this.lang.t().chooseFlavour : this.lang.t().addToCart)
        : (this.lang.isArabic() ? 'مش متاح' : 'Unavailable'),
      addLabel: this.lang.t().addToCart,
      removeLabel: this.lang.t().remove,
      buttonDisabled: !this.canAddMore,
      quantity: this.matchingCartQuantity,
      isDark: this.theme.isDark(),
    };
    // Only what the card looks like rebuilds the iframe; the button/quantity is pushed in live (see postButtonState).
    const { button, buttonDisabled, quantity, ...appearance } = values;
    const buttonHtml = cardButtonHtml(values);
    const previewKey = JSON.stringify([this.product.id, customization, appearance]);
    if (previewKey === this.customizationPreviewKey) {
      if (buttonHtml !== this.customizationButtonHtml) {
        this.customizationButtonHtml = buttonHtml;
        this.postButtonState();
      }
      return;
    }

    const document = cardCustomizationDocument(customization, values);
    this.customizationPreviewKey = previewKey;
    this.customizationButtonHtml = buttonHtml;
    this.cardCustomizationPreview = this.sanitizer.bypassSecurityTrustHtml(document);
  }

  /** Re-sends the latest button state once the iframe (re)loads, in case it changed while loading. */
  onCustomizationFrameLoad(): void {
    this.postButtonState();
  }

  private postButtonState(): void {
    // The iframe is sandboxed without same-origin, so its origin is opaque ("null"): '*' is the only usable target.
    this.customizationFrame?.nativeElement.contentWindow?.postMessage(
      { type: CARD_STATE_MESSAGE, buttonHtml: this.customizationButtonHtml }, '*');
  }

  @HostListener('window:message', ['$event'])
  handleCardAction(event: MessageEvent): void {
    if (event.source !== this.customizationFrame?.nativeElement.contentWindow) return;
    if (event.data?.type !== 'choc-card-action') return;
    if (event.data.action === 'add') this.onAddClick();
    if (event.data.action === 'remove') this.remove();
    if (event.data.action === 'open') this.openProduct();
  }

  get matchingCartQuantity(): number {
    const englishName = this.product.name;
    const arabicName = this.product.nameAr;
    return this.cart.cartItems().filter(item => {
      const cartProduct = item.product as Product & { baseNameEn?: string; baseNameAr?: string };
      return cartProduct.id === this.product.id
        || cartProduct.baseNameEn === englishName
        || (!!arabicName && cartProduct.baseNameAr === arabicName)
        || cartProduct.name.startsWith(`${englishName} - `)
        || cartProduct.name.startsWith(`${englishName} (`)
        || (!!arabicName && !!cartProduct.nameAr && (
          cartProduct.nameAr.startsWith(`${arabicName} - `)
          || cartProduct.nameAr.startsWith(`${arabicName} (`)
        ));
    }).reduce((sum, item) => sum + item.quantity, 0);
  }

  openProduct() {
    this.router.navigate(['/product', this.product.id]);
  }

  onAddClick() {
    if (!this.canAddMore) return;
    if (this.product.variants?.length || this.product.mixedBox) {
      this.openProduct();
    } else {
      this.cart.addToCart(this.product);
    }
  }

  remove() {
    if (this.product.variants?.length || this.product.mixedBox) {
      this.router.navigate(['/product', this.product.id], {
        queryParams: { from: 'shop', cartChoices: '1' }
      });
      return;
    }
    const item = this.cart.cartItems().find(cartItem => cartItem.product.id === this.product.id);
    if (item) this.cart.updateQuantity(item.cartItemId, item.quantity - 1);
  }
  get displayName(): string {
    return this.lang.isArabic() && this.product.nameAr
      ? this.product.nameAr
      : this.product.name;
  }

  get displayDescription(): string {
    return this.lang.isArabic() && this.product.descriptionAr
      ? this.product.descriptionAr
      : this.product.description;
  }
get displayBadge(): string {
  const map: Record<string, keyof Translations> = {
    'Bestseller': 'badgeBestseller',
    'New': 'badgeNew',
    'Customise': 'badgeCustomise',
    'Flavours': 'badgeFlavours',
  };
  const key = map[this.product.badge ?? ''];
  return key ? (this.lang.t()[key] as string) : (this.product.badge ?? '');
}
}