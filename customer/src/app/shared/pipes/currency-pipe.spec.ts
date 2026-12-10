import { TestBed } from '@angular/core/testing';
import { CurrencyPipe } from './currency-pipe';

describe('CurrencyPipe', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [CurrencyPipe] }));

  it('create an instance', () => {
    const pipe = TestBed.inject(CurrencyPipe);
    expect(pipe).toBeTruthy();
  });
});
