import { TestBed } from '@angular/core/testing';
import { CatalogService } from './catalog';
import { CategoryService } from './category';

describe('CategoryService', () => {
  let service: CategoryService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: CatalogService, useValue: {} }] });
    service = TestBed.inject(CategoryService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
