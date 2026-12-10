import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Product } from '../../../core/models/products';
import { VariantPicker } from './variant-picker';

describe('VariantPicker', () => {
  let component: VariantPicker;
  let fixture: ComponentFixture<VariantPicker>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VariantPicker],
    }).compileComponents();

    fixture = TestBed.createComponent(VariantPicker);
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
