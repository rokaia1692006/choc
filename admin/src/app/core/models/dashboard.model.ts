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
}