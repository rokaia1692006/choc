import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DashboardService } from '../../core/services/dashboard.service';
import { ScheduleService } from '../../core/services/schedule.service';
import { DashboardPage } from './dashboard';

describe('DashboardPage', () => {
  let component: DashboardPage;
  let fixture: ComponentFixture<DashboardPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        { provide: DashboardService, useValue: { summary: () => of([]), series: () => of([]) } },
        {
          provide: ScheduleService,
          useValue: {
            settings: () => of({ dailyOrderLimit: 0, dailyProductionUnitLimit: 0, acceptingOrders: true, leadTimeDays: 1, openWeekdays: [] }),
            closedDays: () => of([]),
            setClosed: () => of(void 0),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
