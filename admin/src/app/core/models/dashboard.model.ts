export type Period = 'day' | 'week' | 'month' | 'year';

export interface PeriodSummary {
  period: Period;
  orders: number;
  sales: number;
  costs: number;
  profit: number;
}

export interface SeriesPoint {
  label: string;
  sales: number;
  profit: number;
}

export interface ScheduleSettings {
  dailyOrderLimit: number;
  dailyProductionUnitLimit: number;
  acceptingOrders: boolean;
  pausedMessage?: string | null;
  pausedMessageAr?: string | null;
  openWeekdays: number[];
  leadTimeDays: number;
  maxBookingDaysAhead?: number;
  originAddress?: string;
  originLatitude?: number | null;
  originLongitude?: number | null;
  deliveryBaseFee?: number;
  deliveryMinimumFee?: number;
  fuelPricePerLiter?: number;
  vehicleEfficiencyKmPerLiter?: number;
  deliveryPricePerKm?: number;
  /** Default production units per week (Sat–Fri); 0 = no weekly limit. */
  weeklyUnitLimit?: number;
}

/** One Saturday–Friday week's capacity, as returned by GET /admin/schedule/weeks. */
export interface WeekCapacity {
  weekStart: string;
  weekEnd: string;
  /** Production units allowed that week; 0 = no weekly limit. */
  limit: number;
  /** True when this week has its own limit instead of the default. */
  isCustom: boolean;
  usedUnits: number;
  orders: number;
  openDays: number;
}