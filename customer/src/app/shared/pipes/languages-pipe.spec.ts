import { TestBed } from '@angular/core/testing';
import { LanguagesPipe } from './languages-pipe';

describe('LanguagesPipe', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [LanguagesPipe] }));

  it('create an instance', () => {
    const pipe = TestBed.inject(LanguagesPipe);
    expect(pipe).toBeTruthy();
  });
});
