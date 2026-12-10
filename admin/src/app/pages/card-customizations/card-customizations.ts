import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { cardCustomizationDocument } from '@contracts/card-customization';
import { CardCustomization } from '../../core/models/card-customization.model';
import { CardCustomizationService } from '../../core/services/card-customization.service';

const seasonalStarterHtml = `
<article class="seasonal">
  <span class="ribbon">{{badge}}</span>
  <img class="seasonal-image" src="{{image}}" alt="{{name}}">
  <strong>{{name}}</strong>
  <small class="seasonal-description">{{description}}</small>
  <span class="seasonal-price">{{price}}</span>
  <small class="seasonal-note">Hand-finished for the season</small>
  <div class="seasonal-actions">{{button}}</div>
</article>`;

const seasonalStarterCss = `
.seasonal {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 0 16px;
  background: var(--cacao-cacao-nib, #241812);
  border: 1px solid rgba(201, 167, 107, 0.45);
  border-radius: 2px;
  text-align: center;
}

.seasonal::before {
  content: "";
  display: block;
  flex: none;
  height: 44px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 44'%3E%3Cpath d='M20 0V16M60 0V8M100 0V20' stroke='%23C9A76B' stroke-width='1' fill='none'/%3E%3Crect x='17' y='14' width='6' height='3' fill='%23C9A76B'/%3E%3Ccircle cx='20' cy='26' r='9' fill='%23B9783C' stroke='%23C9A76B'/%3E%3Crect x='57' y='6' width='6' height='3' fill='%23C9A76B'/%3E%3Cpath d='M60 9C70 19 70 32 60 40C50 32 50 19 60 9Z' fill='none' stroke='%23C9A76B'/%3E%3Crect x='97' y='18' width='6' height='3' fill='%23C9A76B'/%3E%3Ccircle cx='100' cy='30' r='9' fill='%238C9A5E' stroke='%23C9A76B'/%3E%3C/svg%3E") repeat-x center top / 120px 44px;
}

.seasonal-image {
  display: block;
  flex: none;
  width: min(calc(100% - 24px), 240px);
  aspect-ratio: 1 / 1;
  margin: 0 auto;
  object-fit: cover;
  background: var(--cacao-milk, #FAF7F3);
  border: 1px solid rgba(201, 167, 107, 0.45);
}

.seasonal strong {
  padding: 8px 14px 0;
  color: var(--cacao-milk, #FAF7F3);
  font-family: var(--font-headline-en, 'Cormorant Garamond', Georgia, serif);
  font-size: 1.35rem;
  font-weight: 600;
  line-height: 1.2;
}

.seasonal-price {
  color: var(--cacao-gold-leaf, #C9A76B);
  font-family: var(--font-body, 'Alexandria', sans-serif);
  font-size: 0.9375rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.seasonal-description {
  padding: 0 12px;
  color: var(--cacao-milk, #FAF7F3);
  font-family: var(--font-body, 'Alexandria', sans-serif);
  font-size: 0.8125rem;
  line-height: 1.5;
}

.seasonal-note {
  padding: 0 12px;
  color: var(--cacao-milk, #FAF7F3);
  font-family: var(--font-body, 'Alexandria', sans-serif);
  font-size: 0.75rem;
}

.seasonal-actions {
  width: 100%;
  margin-top: auto;
  padding: 10px 12px 0;
}

.card-action-button,
.card-quantity-controls button {
  border: 1px solid var(--cacao-gold-leaf, #C9A76B);
  background: var(--cacao-gold-leaf, #C9A76B);
  color: var(--cacao-cacao-nib, #241812);
  padding: 10px 14px;
  font-family: var(--font-body, 'Alexandria', sans-serif);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}

.card-action-button {
  width: 100%;
}

.card-quantity-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--cacao-milk, #FAF7F3);
  font-family: var(--font-body, 'Alexandria', sans-serif);
}

.card-quantity-controls button {
  min-width: 44px;
  font-size: 1.1rem;
}

.card-action-button:hover:not(:disabled),
.card-quantity-controls button:hover:not(:disabled) {
  background: #D9C08F;
}

.card-action-button:disabled,
.card-quantity-controls button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.ribbon {
  position: absolute;
  z-index: 1;
  top: 56px;
  inset-inline-start: 12px;
  padding: 3px 8px;
  background: var(--cacao-gold-leaf, #C9A76B);
  color: var(--cacao-cacao-nib, #241812);
  font-family: var(--font-body, 'Alexandria', sans-serif);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.ribbon:empty {
  display: none;
}`;

@Component({
  selector: 'app-card-customizations',
  imports: [FormsModule],
  templateUrl: './card-customizations.html',
  styleUrl: './card-customizations.css',
})
export class CardCustomizationsPage implements OnInit {
  private readonly api = inject(CardCustomizationService);
  private readonly sanitizer = inject(DomSanitizer);
  items = signal<CardCustomization[]>([]);
  selectedId = signal<number | null>(null);
  name = '';
  html = seasonalStarterHtml;
  css = seasonalStarterCss;
  isActive = true;
  saving = signal(false);
  error = signal('');
  notice = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    this.api.list().subscribe({
      next: items => this.items.set(items),
      error: () => this.error.set('Could not load card designs.'),
    });
  }

  edit(item: CardCustomization): void {
    this.selectedId.set(item.id);
    this.name = item.name;
    this.html = item.html;
    this.css = item.css;
    this.isActive = item.isActive;
    this.error.set('');
    this.notice.set('');
  }

  reset(): void {
    this.selectedId.set(null);
    this.name = '';
    this.html = seasonalStarterHtml;
    this.css = seasonalStarterCss;
    this.isActive = true;
    this.error.set('');
    this.notice.set('');
  }

  previewDocument(): SafeHtml {
    const document = cardCustomizationDocument({ html: this.html, css: this.css }, {
      image: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"%3E%3Crect width="640" height="480" fill="%23f2ebe3"/%3E%3Crect x="72" y="58" width="496" height="364" rx="24" fill="%233a2118"/%3E%3Crect x="92" y="78" width="456" height="324" rx="16" fill="%2373482f" stroke="%23c9a76b" stroke-width="8"/%3E%3Cpath d="M92 150h456" stroke="%23c9a76b" stroke-width="8"/%3E%3Cg fill="%23c9a76b" stroke="%23f2ebe3" stroke-width="6"%3E%3Ccircle cx="190" cy="260" r="48"/%3E%3Ccircle cx="320" cy="260" r="48"/%3E%3Ccircle cx="450" cy="260" r="48"/%3E%3Ccircle cx="255" cy="350" r="32"/%3E%3Ccircle cx="385" cy="350" r="32"/%3E%3C/g%3E%3C/svg%3E',
      name: 'Cocoa Celebration Box',
      description: 'A carefully selected assortment of handcrafted chocolates.',
      price: 'EGP 650',
      badge: 'Festive',
      button: 'Add to cart',
      addLabel: 'Add to cart',
      removeLabel: 'Remove one',
      buttonDisabled: false,
      quantity: 0,
      isDark: false,
    });
    return this.sanitizer.bypassSecurityTrustHtml(document);
  }

  save(): void {
    if (this.saving()) return;
    const name = this.name.trim();
    if (!name || name.length > 80 || this.html.length > 10_000 || this.css.length > 10_000) {
      this.error.set('Enter a name (80 characters max). HTML and CSS are each limited to 10,000 characters.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    const value = { name, html: this.html, css: this.css, isActive: this.isActive };
    const request = this.selectedId() === null
      ? this.api.create(value)
      : this.api.update(this.selectedId()!, value);
    request.subscribe({
      next: saved => {
        this.items.update(current => [...current.filter(item => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));
        this.selectedId.set(saved.id);
        this.notice.set('Card design saved. Staff can select it on a product.');
        this.saving.set(false);
      },
      error: response => {
        this.error.set(response.status === 409
          ? 'That name is already in use, or this design is assigned to a product.'
          : response.status === 400
            ? response.error?.message ?? 'The design contains unsupported HTML or CSS. Check the template tokens and remove external URLs.'
          : 'Could not save this design. Check the markup and try again.');
        this.saving.set(false);
      },
    });
  }

  remove(): void {
    const id = this.selectedId();
    if (id === null || !confirm('Delete this card design?')) return;
    this.api.remove(id).subscribe({
      next: () => {
        this.items.update(current => current.filter(item => item.id !== id));
        this.reset();
      },
      error: () => this.error.set('This design may be assigned to a product. Unassign it before deleting.'),
    });
  }
}
