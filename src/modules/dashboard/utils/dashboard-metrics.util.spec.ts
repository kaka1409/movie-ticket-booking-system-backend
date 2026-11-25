import {
  computeRangeMetrics,
  pendingPaymentsWindow,
} from './dashboard-metrics.util';
import type { DashboardWindow } from './dashboard-window.util';
import type { PaymentBucketRow } from '../interfaces/payment-bucket-row.interface';
import type { BookingItemBucketRow } from '../interfaces/booking-item-bucket-row.interface';
import type { OccupancyRow } from '../interfaces/occupancy-row.interface';
import type { CheckinRow } from '../interfaces/checkin-row.interface';

const day = (key: string, label = key) => ({
  key,
  label,
  start: new Date(`${key}T00:00:00.000Z`),
  end: new Date(
    new Date(`${key}T00:00:00.000Z`).getTime() + 24 * 60 * 60 * 1000,
  ),
});

/** Three day buckets; `dateFrom` splits current rows from previous-window rows. */
const window: DashboardWindow = {
  key: '7d',
  buckets: [
    day('2026-10-01', 'Oct 1'),
    day('2026-10-02', 'Oct 2'),
    day('2026-10-03', 'Oct 3'),
  ],
  start: new Date('2026-10-01T00:00:00.000Z'),
  end: new Date('2026-10-04T00:00:00.000Z'),
  previousStart: new Date('2026-09-24T00:00:00.000Z'),
  previousEnd: new Date('2026-10-01T00:00:00.000Z'),
  previousDateFrom: '2026-09-24',
  dateFrom: '2026-10-01',
  dateTo: '2026-10-03',
};

const payments = (rows: Partial<PaymentBucketRow>[]): PaymentBucketRow[] =>
  rows.map((row) => ({ bucket: '', revenue: 0, payments: 0, ...row }));

const items = (rows: Partial<BookingItemBucketRow>[]): BookingItemBucketRow[] =>
  rows.map((row) => ({
    bucket: '',
    bookings: 0,
    ticketRevenue: 0,
    fnbRevenue: 0,
    seats: 0,
    withCombo: 0,
    ...row,
  }));

const occupancy = (rows: Partial<OccupancyRow>[]): OccupancyRow[] =>
  rows.map((row) => ({ day: '', totalSeats: 0, bookedSeats: 0, ...row }));

const checkins = (rows: Partial<CheckinRow>[]): CheckinRow[] =>
  rows.map((row) => ({ day: '', total: 0, used: 0, ...row }));

const compute = (
  over: {
    paymentRows?: PaymentBucketRow[];
    itemRows?: BookingItemBucketRow[];
    occupancyRows?: OccupancyRow[];
    checkinRows?: CheckinRow[];
  } = {},
) =>
  computeRangeMetrics(
    window,
    over.paymentRows ?? [],
    over.itemRows ?? [],
    over.occupancyRows ?? [],
    over.checkinRows ?? [],
  );

describe('computeRangeMetrics', () => {
  it('sums current-bucket payments into revenue and grows against previous-window rows', () => {
    const { kpi } = compute({
      paymentRows: payments([
        { bucket: '2026-10-01', revenue: 1_500_000 },
        { bucket: '2026-10-02', revenue: 2_500_000.4 },
        { bucket: '2026-09-30', revenue: 1_000_000 }, // previous window
        { bucket: 'not-a-bucket', revenue: 999 }, // unknown bucket → previous too
      ]),
    });

    expect(kpi.revenue.value).toBe(4_000_000);
    // prev = 1,000,000 + 999 = 1,000,999 → (4,000,000 - 1,000,999) / 1,000,999 ≈ 299.6%
    expect(kpi.revenue.growthPercent).toBeCloseTo(299.6, 1);
    expect(kpi.revenue.series).toEqual([
      { label: 'Oct 1', value: 1.5 },
      { label: 'Oct 2', value: 2.5 },
      { label: 'Oct 3', value: 0 },
    ]);
  });

  it('returns zero growth when the previous window has no revenue', () => {
    const { kpi } = compute({
      paymentRows: payments([{ bucket: '2026-10-01', revenue: 500 }]),
    });
    expect(kpi.revenue.growthPercent).toBe(0);
  });

  it('computes tickets and concessions from item rows', () => {
    const { kpi } = compute({
      itemRows: items([
        {
          bucket: '2026-10-01',
          bookings: 4,
          ticketRevenue: 800_000,
          fnbRevenue: 200_000,
          seats: 10,
          withCombo: 2,
        },
        { bucket: '2026-09-28', bookings: 2, seats: 4, withCombo: 1 }, // prev
      ]),
    });

    expect(kpi.tickets.value).toBe(10);
    expect(kpi.tickets.growthPercent).toBe(150); // 10 vs 4
    expect(kpi.concessions.value).toBe(200_000);
    expect(kpi.concessions.series[0]).toEqual({ label: 'Oct 1', value: 0.2 });
  });

  it('derives average ticket price per bucket and guards divide-by-zero', () => {
    const { kpi } = compute({
      itemRows: items([
        { bucket: '2026-10-01', ticketRevenue: 1_000, seats: 4 }, // 250
        { bucket: '2026-10-02', ticketRevenue: 900, seats: 0 }, // no seats → 0
      ]),
    });

    expect(kpi.avgTicketPrice.series).toEqual([
      { label: 'Oct 1', value: 250 },
      { label: 'Oct 2', value: 0 },
      { label: 'Oct 3', value: 0 },
    ]);
    // KPI price = total ticket revenue / total seats = (1000+900)/4 = 475 —
    // seats-less rows still contribute revenue to the numerator.
    expect(kpi.avgTicketPrice.value).toBe(475);
  });

  it('computes attach rate as withCombo/bookings percent', () => {
    const { kpi } = compute({
      itemRows: items([
        { bucket: '2026-10-01', bookings: 8, withCombo: 2 }, // 25%
        { bucket: '2026-10-02', bookings: 0, withCombo: 0 }, // denom 0 → 0
      ]),
    });

    expect(kpi.attachRate.series[0].value).toBe(25);
    expect(kpi.attachRate.series[1].value).toBe(0);
    // current: 2/8 = 25%; no previous → growth 0
    expect(kpi.attachRate.value).toBe(25);
    expect(kpi.attachRate.growthPercent).toBe(0);
  });

  it('computes check-in rate and folds days before dateFrom into previous', () => {
    const { kpi } = compute({
      checkinRows: checkins([
        { day: '2026-10-01', total: 10, used: 5 },
        { day: '2026-10-02', total: 10, used: 10 },
        { day: '2026-09-30', total: 4, used: 2 }, // previous window
      ]),
    });

    expect(kpi.checkinRate.value).toBe(75); // 15/20
    expect(kpi.checkinRate.series).toEqual([
      { label: 'Oct 1', value: 50 },
      { label: 'Oct 2', value: 100 },
      { label: 'Oct 3', value: 0 },
    ]);
    expect(kpi.checkinRate.growthPercent).toBe(50); // 75 vs 50
  });

  it('computes occupancy rate, peak, and difference from the bucket average', () => {
    const { kpi } = compute({
      occupancyRows: occupancy([
        { day: '2026-10-01', totalSeats: 100, bookedSeats: 50 }, // 50%
        { day: '2026-10-02', totalSeats: 100, bookedSeats: 80 }, // 80%
        { day: '2026-10-03', totalSeats: 0, bookedSeats: 0 }, // denom 0 → 0%
      ]),
    });

    expect(kpi.occupancy.totalSeats).toBe(200);
    expect(kpi.occupancy.bookedSeats).toBe(130);
    expect(kpi.occupancy.ratePercent).toBe(65); // 130/200
    expect(kpi.occupancy.peakPercent).toBe(80);
    // bucket rates: 50, 80, 0 → avg 43.33; 65 - 43.33 = 21.7
    expect(kpi.occupancy.differenceFromAverage).toBeCloseTo(21.7, 1);
    expect(kpi.occupancy.series.map((p) => p.value)).toEqual([50, 80, 0]);
  });

  it('builds analytics points per bucket from item rows', () => {
    const { analytics } = compute({
      itemRows: items([
        {
          bucket: '2026-10-01',
          ticketRevenue: 1_000_000.6,
          fnbRevenue: 250_000.4,
          seats: 12,
        },
      ]),
    });

    expect(analytics).toHaveLength(3);
    expect(analytics[0]).toEqual({
      label: 'Oct 1',
      ticketRevenue: 1_000_001,
      fnbRevenue: 250_000,
      totalRevenue: 1_250_001,
      attendance: 12,
    });
    expect(analytics[2]).toEqual({
      label: 'Oct 3',
      ticketRevenue: 0,
      fnbRevenue: 0,
      totalRevenue: 0,
      attendance: 0,
    });
  });

  it('returns all-zero KPIs for empty rows', () => {
    const { kpi } = compute();
    expect(kpi.revenue.value).toBe(0);
    expect(kpi.tickets.value).toBe(0);
    expect(kpi.occupancy.ratePercent).toBe(0);
    expect(kpi.occupancy.peakPercent).toBe(0);
    expect(kpi.occupancy.differenceFromAverage).toBe(0);
    expect(kpi.checkinRate.value).toBe(0);
  });
});

describe('computeRangeMetrics — monthly (12m) windows', () => {
  const monthlyWindow: DashboardWindow = {
    ...window,
    key: '12m',
    buckets: [
      day('2026-08', 'Aug'),
      day('2026-09', 'Sep'),
      day('2026-10', 'Oct'),
    ],
    dateFrom: '2026-08-01',
  };

  it('folds day rows into YYYY-MM buckets for occupancy and check-in', () => {
    const result = computeRangeMetrics(
      monthlyWindow,
      [],
      [],
      occupancy([
        { day: '2026-10-05', totalSeats: 50, bookedSeats: 25 },
        { day: '2026-10-20', totalSeats: 50, bookedSeats: 25 }, // same month bucket
        { day: '2026-09-10', totalSeats: 100, bookedSeats: 10 }, // prev month → prev
      ]),
      checkins([
        { day: '2026-10-05', total: 10, used: 5 },
        { day: '2026-10-20', total: 10, used: 5 },
      ]),
    );

    // dateFrom is the first day of the earliest bucket, so September is a
    // CURRENT bucket here (previous rows would be days < 2026-08-01):
    // Aug 0/0, Sep 10/100 = 10%, Oct (25+25)/(50+50) = 50%.
    // Overall: 60 booked / 200 seats = 30%.
    expect(result.kpi.occupancy.ratePercent).toBe(30);
    expect(result.kpi.occupancy.series.map((p) => p.value)).toEqual([
      0, 10, 50,
    ]);
    // check-in October = 10/20 = 50%
    expect(result.kpi.checkinRate.value).toBe(50);
  });
});

describe('pendingPaymentsWindow', () => {
  it('counts intents and buckets them by [start, end)', () => {
    const result = pendingPaymentsWindow(window, [
      new Date('2026-10-01T12:00:00.000Z'), // bucket Oct 1
      new Date('2026-10-01T23:59:59.999Z'), // still Oct 1
      new Date('2026-10-02T00:00:00.000Z'), // bucket Oct 2 boundary
      new Date('2026-09-30T00:00:00.000Z'), // outside all buckets
    ]);

    expect(result.value).toBe(4);
    expect(result.growthPercent).toBeNull();
    expect(result.series).toEqual([
      { label: 'Oct 1', value: 2 },
      { label: 'Oct 2', value: 1 },
      { label: 'Oct 3', value: 0 },
    ]);
  });
});
