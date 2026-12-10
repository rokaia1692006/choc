import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth';
import { LanguageService } from './language';
import { ForgetPassPage } from '../../pages/forget-pass-page/forget-pass-page';

describe('ForgetPassPage', () => {
  let component: ForgetPassPage;
  let fixture: ComponentFixture<ForgetPassPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgetPassPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {} },
        { provide: LanguageService, useValue: { isArabic: () => false } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgetPassPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
