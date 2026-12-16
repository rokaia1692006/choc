import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, Observable, ReplaySubject, share, timer } from 'rxjs';
import { Category as ApiCategory } from '@contracts/Category';
import { StorefrontProduct } from '@contracts/product';
import { API_URL, MEDIA_URL } from '../api.config';
import { Category, Product, productTypes } from '../models/products';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private http = inject(HttpClient);
  private readonly productsUrl = `${API_URL}/storefront/products`;
  private productsRequest?: Observable<Product[]>;

  products(): Observable<Product[]> {
    this.productsRequest ??= this.http.get<StorefrontProduct[]>(this.productsUrl).pipe(
      map(products => products.filter(product => product.type === 'box').map(product => this.toProduct(product))),
      share({
        connector: () => new ReplaySubject<Product[]>(1),
        resetOnError: true,
        resetOnComplete: () => timer(30_000),
        resetOnRefCountZero: false
      })
    );
    return this.productsRequest;
  }

  refreshProducts(): Observable<Product[]> {
    this.productsRequest = undefined;
    return this.products();
  }

  featuredProducts(): Observable<Product[]> {
    return this.products().pipe(map(products => products.filter(product => product.featured)));
  }

  product(id: number): Observable<Product> {
    return this.http.get<StorefrontProduct>(`${this.productsUrl}/${id}`).pipe(
      map(product => {
        if (product.type !== 'box') throw new Error('Only boxes are sold in the storefront.');
        return product;
      }),
      map(product => this.toProduct(product))
    );
  }

  categories(): Observable<Category[]> {
    return this.http.get<ApiCategory[]>(`${API_URL}/storefront/categories`).pipe(
      map(categories => categories
        .filter(category => category.isActive)
        .map(category => ({
          id: category.id,
          name: category.name.en,
          nameAr: category.name.ar
        })))
    );
  }

  private toProduct(source: StorefrontProduct): Product {
    const flavours: productTypes[] = source.box?.bonbons.map(bonbon => ({
      id: String(bonbon.id),
      flavour: bonbon.name.en,
      flavourAr: bonbon.name.ar,
      label: bonbon.name.en,
      labelAr: bonbon.name.ar,
      type: bonbon.type,
      priceModifier: 0,
      crossSectionImage: this.resolveMediaUrl(bonbon.imageUrl),
      available: bonbon.available,
      piecePrice: bonbon.piecePrice ?? null
    })) ?? [];

    return {
      id: source.id,
      type: source.type,
      sellIndividually: source.sellIndividually ?? source.type === 'bar',
      name: source.name.en,
      nameAr: source.name.ar,
      description: source.description.en,
      descriptionAr: source.description.ar,
      detailedDescription: source.details.en,
      detailedDescriptionAr: source.details.ar,
      price: source.price,
      image: this.resolveMediaUrl(source.imageUrl),
      images: source.galleryUrls.map(image => this.resolveMediaUrl(image)),
      categoryId: source.categoryIds?.[0],
      categoryIds: source.categoryIds ?? [],
      featured: source.featured,
      badge: source.badge?.en,
      badgeAr: source.badge?.ar,
      inStock: source.inStock,
      stockLeft: source.stockLeft ?? null,
      availability: source.availability,
      cardCustomization: source.cardCustomization,
      fixedContents: source.box?.mode === 'fixed' ? source.box.fixedContents.map(content => ({
        id: content.bonbonId,
        name: content.name.en,
        nameAr: content.name.ar,
        image: this.resolveMediaUrl(content.imageUrl),
        type: content.type,
        pieces: content.pieces,
      })) : [],
      mixedBox: source.box?.mode === 'mixed' ? {
        totalPieces: source.box.totalPieces,
        minPerFlavour: 0,
        flavours,
        pricedBySelection: source.box.pricedBySelection ?? false,
        basePrice: source.box.basePrice ?? 0,
        roundTo: source.box.roundTo ?? 0
      } : null
    };
  }

  private resolveMediaUrl(value: string): string {
    try {
      const url = new URL(value, API_URL);
      if (url.pathname.startsWith('/uploads/')) {
        return new URL(url.pathname, MEDIA_URL).href;
      }
      return url.href;
    } catch {
      return value;
    }
  }
}