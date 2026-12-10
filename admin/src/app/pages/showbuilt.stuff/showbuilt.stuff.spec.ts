import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ShowbuiltStuff } from './showbuilt.stuff';

describe('ShowbuiltStuff', () => {
  let component: ShowbuiltStuff;
  let fixture: ComponentFixture<ShowbuiltStuff>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShowbuiltStuff],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ShowbuiltStuff);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
