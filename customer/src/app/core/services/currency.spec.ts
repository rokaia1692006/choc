import { TestBed } from '@angular/core/testing';

import { CurrencyService } from './currency';

describe('CurrencyService', () => {
  let service: CurrencyService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CurrencyService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('rounds EGP prices to whole pounds', () => {
    service.setCurrency('EGP');
    expect(service.format(499.5)).toBe('EGP 500');
  });

  it('keeps fractional precision for other currencies', () => {
    service.setCurrency('USD');
    expect(service.format(499.5)).toBe('$ 9.99');
  });
});
