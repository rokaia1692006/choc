import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Product } from '../../../core/models/products';
import { ProductDiscription } from './product-discription';

describe('ProductDiscription', () => {
  let component: ProductDiscription;
  let fixture: ComponentFixture<ProductDiscription>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDiscription],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductDiscription);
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
