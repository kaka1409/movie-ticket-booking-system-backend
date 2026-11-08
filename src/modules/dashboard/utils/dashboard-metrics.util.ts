import type { DashboardBucket, DashboardWindow } from './dashboard-window.util';
import type { PaymentBucketRow } from '../interfaces/payment-bucket-row.interface';
import type { BookingItemBucketRow } from '../interfaces/booking-item-bucket-row.interface';
import type { OccupancyRow } from '../interfaces/occupancy-row.interface';
import type { CheckinRow } from '../interfaces/checkin-row.interface';

const MILLION = 1_000_000;

export interface KpiPoint {
  label: string;
  value: number;
}

export interface KpiRangeData {
  value: number;
  growthPercent: number | null;
  series: KpiPoint[];
}

export interface KpiOccupancyRange {
  ratePercent: number;
  peakPercent: number;
  differenceFromAverage: number;
  totalSeats: number;
  bookedSeats: number;
  series: KpiPoint[];
}

export interface RangeKpiSlice {
  revenue: KpiRangeData;
  tickets: KpiRangeData;
  concessions: KpiRangeData;
  occupancy: KpiOccupancyRange;
  avgTicketPrice: KpiRangeData;
  attachRate: KpiRangeData;
  checkinRate: KpiRangeData;
}

export interface AnalyticsPoint {
  label: string;
  ticketRevenue: number;
  fnbRevenue: number;
  totalRevenue: number;
  attendance: number;
}

export interface RangeComputation {
  kpi: RangeKpiSlice;
  analytics: AnalyticsPoint[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundMoney(value: number): number {
  return Math.round(value);
}

function roundMillions(value: number): number {
  return Math.round((value / MILLION) * 100) / 100;
}

function growthPercent(current: number, previous: number): number {
  if (previous <= 0) return 0;
  return round1(((current - previous) / previous) * 100);
}

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return round1((numerator / denominator) * 100);
}

/** Monthly windows key occupancy/check-in rows by `YYYY-MM`, day windows by date. */
function dayBucketKey(window: DashboardWindow, day: string): string {
  return window.key === '12m' ? day.slice(0, 7) : day;
}

function sumBy<T>(rows: T[], pick: (row: T) => number): number {
  return rows.reduce((total, row) => total + pick(row), 0);
}

interface DayAggregate {
  totalSeats: number;
  bookedSeats: number;
}

interface CheckinAggregate {
  total: number;
  used: number;
}

/** Folds per-day rows into per-bucket aggregates, split current vs previous. */
function foldDayRows<TRow extends { day: string }, TAcc>(
  window: DashboardWindow,
  rows: TRow[],
  create: () => TAcc,
  fold: (acc: TAcc, row: TRow) => void,
): { current: Map<string, TAcc>; previous: Map<string, TAcc> } {
  const current = new Map<string, TAcc>();
  const previous = new Map<string, TAcc>();
  for (const row of rows) {
    const target = row.day < window.dateFrom ? previous : current;
    const key = dayBucketKey(window, row.day);
    const acc = target.get(key) ?? create();
    fold(acc, row);
    target.set(key, acc);
  }
  return { current, previous };
}

/**
 * Assembles one reporting window's KPI slice + chart series from the bucketed
 * repository rows. Rows outside the current bucket keys belong to the
 * previous window and only feed the growth denominators.
 */
export function computeRangeMetrics(
  window: DashboardWindow,
  paymentRows: PaymentBucketRow[],
  itemRows: BookingItemBucketRow[],
  occupancyRows: OccupancyRow[],
  checkinRows: CheckinRow[],
): RangeComputation {
  const curKeys = new Set(window.buckets.map((bucket) => bucket.key));
  const curPayments = paymentRows.filter((row) => curKeys.has(row.bucket));
  const prevPayments = paymentRows.filter((row) => !curKeys.has(row.bucket));
  const curItems = itemRows.filter((row) => curKeys.has(row.bucket));
  const prevItems = itemRows.filter((row) => !curKeys.has(row.bucket));

  const payByKey = new Map(curPayments.map((row) => [row.bucket, row]));
  const itemByKey = new Map(curItems.map((row) => [row.bucket, row]));

  const occupancy = foldDayRows(
    window,
    occupancyRows,
    (): DayAggregate => ({ totalSeats: 0, bookedSeats: 0 }),
    (acc, row) => {
      acc.totalSeats += row.totalSeats;
      acc.bookedSeats += row.bookedSeats;
    },
  );
  const checkin = foldDayRows(
    window,
    checkinRows,
    (): CheckinAggregate => ({ total: 0, used: 0 }),
    (acc, row) => {
      acc.total += row.total;
      acc.used += row.used;
    },
  );

  const seriesFor = <T>(
    buckets: DashboardBucket[],
    byKey: Map<string, T>,
    pick: (row: T | undefined) => number,
  ): KpiPoint[] =>
    buckets.map((bucket) => ({
      label: bucket.label,
      value: pick(byKey.get(bucket.key)),
    }));

  /* Revenue — payment.amount of successful booking charges. */
  const revenueValue = sumBy(curPayments, (row) => row.revenue);
  const prevRevenue = sumBy(prevPayments, (row) => row.revenue);
  const revenue: KpiRangeData = {
    value: roundMoney(revenueValue),
    growthPercent: growthPercent(revenueValue, prevRevenue),
    series: seriesFor(window.buckets, payByKey, (row) =>
      roundMillions(row?.revenue ?? 0),
    ),
  };

  /* Tickets sold — seats on paid bookings. */
  const ticketValue = sumBy(curItems, (row) => row.seats);
  const prevTicketValue = sumBy(prevItems, (row) => row.seats);
  const tickets: KpiRangeData = {
    value: ticketValue,
    growthPercent: growthPercent(ticketValue, prevTicketValue),
    series: seriesFor(window.buckets, itemByKey, (row) => row?.seats ?? 0),
  };

  /* Concessions — combo + food line revenue. */
  const fnbValue = sumBy(curItems, (row) => row.fnbRevenue);
  const prevFnbValue = sumBy(prevItems, (row) => row.fnbRevenue);
  const concessions: KpiRangeData = {
    value: roundMoney(fnbValue),
    growthPercent: growthPercent(fnbValue, prevFnbValue),
    series: seriesFor(window.buckets, itemByKey, (row) =>
      roundMillions(row?.fnbRevenue ?? 0),
    ),
  };

  /* Average ticket price — seat revenue per seat sold. */
  const ticketRevenueValue = sumBy(curItems, (row) => row.ticketRevenue);
  const prevTicketRevenue = sumBy(prevItems, (row) => row.ticketRevenue);
  const prevSeats = prevTicketValue;
  const avgPrice = ticketValue > 0 ? ticketRevenueValue / ticketValue : 0;
  const prevAvgPrice = prevSeats > 0 ? prevTicketRevenue / prevSeats : 0;
  const avgTicketPrice: KpiRangeData = {
    value: Math.round(avgPrice),
    growthPercent: growthPercent(avgPrice, prevAvgPrice),
    series: seriesFor(window.buckets, itemByKey, (row) =>
      row && row.seats > 0 ? Math.round(row.ticketRevenue / row.seats) : 0,
    ),
  };

  /* Attach rate — share of paid bookings carrying a combo. */
  const bookingCount = sumBy(curItems, (row) => row.bookings);
  const withComboCount = sumBy(curItems, (row) => row.withCombo);
  const prevBookingCount = sumBy(prevItems, (row) => row.bookings);
  const prevWithCombo = sumBy(prevItems, (row) => row.withCombo);
  const attachRateValue = percent(withComboCount, bookingCount);
  const prevAttachRate = percent(prevWithCombo, prevBookingCount);
  const attachRate: KpiRangeData = {
    value: attachRateValue,
    growthPercent: growthPercent(attachRateValue, prevAttachRate),
    series: seriesFor(window.buckets, itemByKey, (row) =>
      percent(row?.withCombo ?? 0, row?.bookings ?? 0),
    ),
  };

  /* Check-in rate — used tickets over attendable tickets of window showtimes. */
  const checkinTotals = (acc: Map<string, CheckinAggregate>) => {
    let total = 0;
    let used = 0;
    for (const row of acc.values()) {
      total += row.total;
      used += row.used;
    }
    return { total, used };
  };
  const curCheckin = checkinTotals(checkin.current);
  const prevCheckin = checkinTotals(checkin.previous);
  const checkinRateValue = percent(curCheckin.used, curCheckin.total);
  const prevCheckinRate = percent(prevCheckin.used, prevCheckin.total);
  const checkinRate: KpiRangeData = {
    value: checkinRateValue,
    growthPercent: growthPercent(checkinRateValue, prevCheckinRate),
    series: window.buckets.map((bucket) => {
      const acc = checkin.current.get(bucket.key) ?? { total: 0, used: 0 };
      return { label: bucket.label, value: percent(acc.used, acc.total) };
    }),
  };

  /* Occupancy — paid seats over room seats of window showtimes. */
  const occTotals = (acc: Map<string, DayAggregate>) => {
    let totalSeats = 0;
    let bookedSeats = 0;
    for (const row of acc.values()) {
      totalSeats += row.totalSeats;
      bookedSeats += row.bookedSeats;
    }
    return { totalSeats, bookedSeats };
  };
  const curOcc = occTotals(occupancy.current);
  const occupancyRates = window.buckets.map((bucket) => {
    const acc = occupancy.current.get(bucket.key) ?? {
      totalSeats: 0,
      bookedSeats: 0,
    };
    return acc.totalSeats > 0 ? (acc.bookedSeats / acc.totalSeats) * 100 : 0;
  });
  const occupancyValue =
    curOcc.totalSeats > 0 ? (curOcc.bookedSeats / curOcc.totalSeats) * 100 : 0;
  const occupancySlice: KpiOccupancyRange = {
    ratePercent: round1(occupancyValue),
    peakPercent: round1(Math.max(0, ...occupancyRates)),
    differenceFromAverage: round1(
      occupancyValue -
        (occupancyRates.length > 0
          ? occupancyRates.reduce((a, b) => a + b, 0) / occupancyRates.length
          : 0),
    ),
    totalSeats: curOcc.totalSeats,
    bookedSeats: curOcc.bookedSeats,
    series: window.buckets.map((bucket, index) => ({
      label: bucket.label,
      value: round1(occupancyRates[index]),
    })),
  };

  const analytics: AnalyticsPoint[] = window.buckets.map((bucket) => {
    const item = itemByKey.get(bucket.key);
    const ticketRevenue = item?.ticketRevenue ?? 0;
    const fnbRevenue = item?.fnbRevenue ?? 0;
    return {
      label: bucket.label,
      ticketRevenue: roundMoney(ticketRevenue),
      fnbRevenue: roundMoney(fnbRevenue),
      totalRevenue: roundMoney(ticketRevenue + fnbRevenue),
      attendance: item?.seats ?? 0,
    };
  });

  return {
    kpi: {
      revenue,
      tickets,
      concessions,
      occupancy: occupancySlice,
      avgTicketPrice,
      attachRate,
      checkinRate,
    },
    analytics,
  };
}

/** Pending-payments KPI for one window: open intents now, histogram by bucket. */
export function pendingPaymentsWindow(
  window: DashboardWindow,
  pendingCreatedAts: Date[],
): KpiRangeData {
  return {
    value: pendingCreatedAts.length,
    growthPercent: null,
    series: window.buckets.map((bucket: DashboardBucket) => ({
      label: bucket.label,
      value: pendingCreatedAts.filter(
        (createdAt) => createdAt >= bucket.start && createdAt < bucket.end,
      ).length,
    })),
  };
}
