import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CityManager } from './city.manager';

describe('CityManager', () => {
  let component: CityManager;
  let fixture: ComponentFixture<CityManager>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CityManager],
    }).compileComponents();

    fixture = TestBed.createComponent(CityManager);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
