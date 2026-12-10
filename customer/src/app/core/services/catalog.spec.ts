import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_URL } from '../api.config';
import { StorefrontProduct } from '@contracts/product';
import { CatalogService } from './catalog';
import { Component, OnInit } from '@angular/core';
describe('CatalogService', () => {
  let service: CatalogService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(CatalogService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists boxes only and does not expose standalone bonbons or bars', () => {
    const products = [
      product(1, 'bonbon', false, true),
      product(2, 'bar', true, false),
      product(3, 'box', false, false)
    ];

    service.products().subscribe(result => {
      expect(result.map(item => item.id)).toEqual([3]);
    });

    http.expectOne(`${API_URL}/storefront/products`).flush(products);
  });

  it('keeps only featured boxes', () => {
    service.featuredProducts().subscribe(result => {
      expect(result.map(item => item.id)).toEqual([]);
    });

    http.expectOne(`${API_URL}/storefront/products`).flush([
      product(1, 'bonbon', false, true),
      product(2, 'box', false, false)
    ]);
  });

  it('shares the catalog request between product and featured product consumers', () => {
    service.products().subscribe();
    service.featuredProducts().subscribe();

    http.expectOne(`${API_URL}/storefront/products`).flush([product(1, 'bonbon', false, true)]);
  });
});

function product(id: number, type: 'bonbon' | 'bar' | 'box', sellIndividually: boolean, featured: boolean): StorefrontProduct {
  return {
    id,
    type,
    sellIndividually,
    name: { en: `Product ${id}`, ar: '' },
    description: { en: '', ar: '' },
    details: { en: '', ar: '' },
    imageUrl: '/uploads/product.jpg',
    galleryUrls: [],
    categoryIds: [],
    badge: null,
    availability: { from: null, until: null },
    sku: '',
    weightGrams: 0,
    shelfLifeDays: 0,
    featured,
    sortOrder: id,
    allergens: [],
    price: 10,
    needsReprice: false,
    productionBatchSize: 1,
    productionDaysPerBatch: 1,
    box: null,
    inStock: true,
    ingredientNames: [],
    cardCustomization: null
  } as StorefrontProduct;
}
