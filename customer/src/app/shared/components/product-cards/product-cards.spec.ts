import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Product } from '../../../core/models/products';
import { ProductCards } from './product-cards';

describe('ProductCards', () => {
  let component: ProductCards;
  let fixture: ComponentFixture<ProductCards>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCards],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductCards);
    fixture.componentRef.setInput('product', {
      id: 1,
      type: 'box',
      name: 'Sample',
      description: '',
      price: 1,
      image: '/assets/sample.jpg',
      mixedBox: null,
    } satisfies Product);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
