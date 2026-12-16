import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Ingredient, PACK_UNITS, PackUnit, RecipeProductDraft } from '../../core/models/Ingredient.model';
import { UNIT } from '@contracts/ingredient';
import { Product, ProductInput, ProductStatus } from '../../core/models/product.model';
import { PriceQuote } from '../../core/models/pricing.model';
import { IngredientService } from '../../core/services/Ingredient.service';
import { PricingService } from '../../core/services/pricing.service';
import { ProductService } from '../../core/services/product.service';
import { mediaUrl } from '../../core/api.config';
import { ErrorLine } from '../../shared/components/error-line/error-line';
import { MoneyPipe } from '../../shared/pipes/money-pipe';
import { HttpErrorResponse } from '@angular/common/http';
import { switchMap } from 'rxjs';

@Component({
  selector: 'app-product-builder',
  imports: [FormsModule, RouterLink, ErrorLine, MoneyPipe],
  templateUrl: './product.html',
  styleUrl: './product.css',
})
export class ProductPage implements OnInit {
  private api = inject(IngredientService);
  private products = inject(ProductService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private pricing = inject(PricingService);

  cur = this.pricing.currency;
  ingredients = signal<Ingredient[]>([]);
  build = signal<Product | null>(null);
  imageUrl = signal('');
  status = signal<ProductStatus>('active');
  saving = signal(false);
  uploadingImage = signal(false);
  error = signal('');
  mediaUrl = mediaUrl;

  d: RecipeProductDraft = {
    type: 'bonbon', name: { en: '', ar: '' }, description: { en: '', ar: '' },
    yieldPieces: 12, wastePct: 3, packagingCost: 0, labourCost: 0,
    profitPct: 40, profitMode: 'markup', roundTo: 0.5, priceOverride: null,
    lines: [{ ingredientId: null, qty: 0, unit: 'g' }],
  };

  ngOnInit() {
    this.api.list().subscribe({
      next: r => {
        this.ingredients.set(r);
        const id = Number(this.route.snapshot.queryParamMap.get('id'));
        if (Number.isInteger(id) && id > 0) this.loadBuild(id);
      },
      error: () => this.error.set('Could not load ingredients. Reload the page.'),
    });
  }

  private loadBuild(id: number) {
    this.products.get(id).subscribe({
      next: product => {
        if (product.type !== 'bonbon' && product.type !== 'bar') {
          this.error.set('Only a built bonbon or bar can be edited here.');
          return;
        }
        this.build.set(product);
        this.imageUrl.set(product.imageUrl ?? '');
        this.status.set(product.status);
        this.d = {
          ...this.d,
          type: product.type,
          name: { ...product.name },
          description: { ...product.description },
          profitPct: product.profitPercent > 0 ? product.profitPercent : 40,
          profitMode: product.profitPercent > 0 ? product.profitMode : 'markup',
          roundTo: product.profitPercent > 0 ? product.roundTo : 0.5,
          priceOverride: product.priceOverride,
          yieldPieces: 1,
          wastePct: 0,
          lines: product.recipe.map(line => ({
            ingredientId: line.ingredientId,
            qty: line.quantity,
            unit: this.ingredients().find(ingredient => ingredient.id === line.ingredientId)?.unit ?? 'g',
          })),
        };
        if (this.d.lines.length === 0) this.addLine();
      },
      error: () => this.error.set('Could not load this built product.'),
    });
  }

  get q(): PriceQuote {
    return this.pricing.quote(this.ingredients(), this.d.lines, this.d);
  }

  get selling(): number {
    return this.pricing.sellingPrice(this.q, this.d.priceOverride);
  }

  get profitEach(): number {
    return this.selling - this.q.costPerPiece;
  }

  get profitOfPrice(): number {
    return this.selling > 0 ? (this.profitEach / this.selling) * 100 : 0;
  }

    get canSave(): boolean {
      return !!this.imageUrl()
        && !this.uploadingImage()
        && Number.isFinite(this.d.yieldPieces)
        && this.d.yieldPieces > 0
        && this.selling > 0
        && this.d.name.en.trim().length > 0
      && this.q.problems.length === 0
      && this.d.lines.some(l => l.ingredientId !== null && l.qty > 0);
  }

    uploadImage(event: Event) {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5_000_000) {
        this.error.set('Use a JPG, PNG or WebP image under 5 MB.');
        return;
      }
      this.error.set('');
      this.uploadingImage.set(true);
      this.products.upload(file).subscribe({
        next: result => {
          this.imageUrl.set(result.url);
          this.uploadingImage.set(false);
        },
        error: () => {
          this.uploadingImage.set(false);
          this.error.set('Image upload failed. Try a JPG, PNG or WebP under 5 MB.');
        },
      });
    }

  addLine() {
    this.d.lines.push({ ingredientId: null, qty: 0, unit: 'g' });
  }

  removeLine(n: number) {
    this.d.lines.splice(n, 1);
    if (this.d.lines.length === 0) this.addLine();
  }

  unitsFor(id: number | null): PackUnit[] {
    const ing = this.ingredients().find(i => i.id === id);
    return ing ? PACK_UNITS.filter(u => this.pricing.baseOf(u) === this.pricing.baseOf(ing.packUnit)) : PACK_UNITS;
  }

  picked(n: number) {
    const line = this.d.lines[n];
    const ing = this.ingredients().find(i => i.id === line.ingredientId);
    if (ing && this.pricing.baseOf(line.unit) !== this.pricing.baseOf(ing.packUnit)) line.unit = ing.packUnit;
  }

  save() {
    this.saving.set(true);
    this.error.set('');
    if (this.build()) {
      const current = this.build()!;
      const { id, ...existing } = current;
      const body: ProductInput = {
        ...existing,
        type: this.d.type,
        name: this.d.name,
        description: this.d.description,
        imageUrl: this.imageUrl(),
        status: this.status(),
        profitPercent: this.d.profitPct,
        profitMode: this.d.profitMode,
        roundTo: this.d.roundTo,
        priceOverride: this.d.priceOverride,
        recipe: this.d.lines
          .filter(line => line.ingredientId !== null && line.qty > 0)
          .map(line => ({
            ingredientId: line.ingredientId!,
            quantity: line.qty * UNIT[line.unit].factor * (1 + this.d.wastePct / 100) / this.d.yieldPieces,
          })),
        box: null,
      };
      this.products.update(id, body).subscribe({
        next: () => this.router.navigate(['/built-products']),
        error: (error: HttpErrorResponse) => {
          this.saving.set(false);
          const message = typeof error.error?.message === 'string' ? error.error.message : '';
          this.error.set(message || 'The built product was not updated. Check the recipe and try again.');
        },
      });
      return;
    }
    const body: RecipeProductDraft = {
      ...this.d,
      packagingCost: 0,
      labourCost: 0,
      profitPct: 0,
      profitMode: 'markup',
      roundTo: 0,
      priceOverride: null,
      lines: this.d.lines.filter(l => l.ingredientId !== null && l.qty > 0),
    };
    this.api.createProductFromRecipe(body).subscribe({
      next: result => this.products.get(result.id).pipe(
        switchMap(product => {
          const { id, ...existing } = product;
          return this.products.update(id, {
            ...existing,
            imageUrl: this.imageUrl(),
            status: this.status(),
            profitPercent: this.d.profitPct,
            profitMode: this.d.profitMode,
            roundTo: this.d.roundTo,
            priceOverride: this.d.priceOverride,
          });
        })
      ).subscribe({
        next: () => this.router.navigate(['/built-products']),
        error: (error: HttpErrorResponse) => {
          this.saving.set(false);
          const message = typeof error.error?.message === 'string' ? error.error.message : '';
          this.error.set(message || 'The recipe was saved, but its image could not be attached. Edit the build and try again.');
        },
      }),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const message = typeof error.error?.message === 'string' ? error.error.message : '';
        this.error.set(message || 'The product was not created. Check the recipe and try again.');
      },
    });
  }
}