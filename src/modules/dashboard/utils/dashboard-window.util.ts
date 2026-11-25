/**
 * Reporting windows for the admin dashboard. Buckets are aligned to cinema
 * wall-clock days/months (`Asia/Ho_Chi_Minh`), never the host timezone — the
 * same convention as `common/utils/time-zone.ts`. `key` is the wire bucket id
 * the raw SQL aggregates return (`YYYY-MM-DD` for day ranges, `YYYY-MM` for
 * the monthly one), so service code can join rows to buckets without date math.
 */
import { toDateKey } from 'src/common/utils/date-key.util';
import {
  CINEMA_TIME_ZONE,
  todayInZone,
  wallClockToInstant,
} from 'src/common/utils/time-zone';

export type DashboardRangeKey = '7d' | '30d' | '12m';
export const DASHBOARD_RANGES: DashboardRangeKey[] = ['7d', '30d', '12m'];

export interface DashboardBucket {
  key: string;
  label: string;
  /** Inclusive instant bounds of the bucket. */
  start: Date;
  end: Date;
}

export interface DashboardWindow {
  key: DashboardRangeKey;
  buckets: DashboardBucket[];
  /** First bucket start — every metric query reads `[start, end)`. */
  start: Date;
  end: Date;
  /** Equal-length window immediately before `start`, for growth deltas. */
  previousStart: Date;
  previousEnd: Date;
  /** Cinema wall-clock dates (`YYYY-MM-DD`) covering prev + current buckets. */
  previousDateFrom: string;
  dateFrom: string;
  dateTo: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const dateKey = toDateKey;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function dayLabel(date: Date): string {
  return `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}`;
}

function monthLabel(year: number, month: number): string {
  return `${pad2(month)}/${String(year).slice(2)}`;
}

function monthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

/** Cinema wall-clock midnight instants bounding one calendar day. */
function dayBounds(date: Date): { start: Date; end: Date } {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return {
    start: wallClockToInstant(
      { year, month, day, hours: 0, minutes: 0 },
      CINEMA_TIME_ZONE,
    ),
    end: wallClockToInstant(
      {
        year: next.getUTCFullYear(),
        month: next.getUTCMonth() + 1,
        day: next.getUTCDate(),
        hours: 0,
        minutes: 0,
      },
      CINEMA_TIME_ZONE,
    ),
  };
}

function buildDayWindow(
  key: '7d' | '30d',
  days: number,
  now: Date,
): DashboardWindow {
  const today = todayInZone(now);
  const dates: Date[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    dates.push(new Date(today.getTime() - offset * DAY_MS));
  }

  const buckets = dates.map((date) => {
    const { start, end } = dayBounds(date);
    return { key: dateKey(date), label: dayLabel(date), start, end };
  });

  const start = buckets[0].start;
  const end = buckets[buckets.length - 1].end;
  const previousStart = new Date(start.getTime() - days * DAY_MS);
  const previousEnd = start;
  // The previous window holds `days` cinema dates ending the day before
  // `dateFrom`, so its first date is `today - (2*days - 1)`.
  const previousDateFrom = dateKey(
    new Date(today.getTime() - (2 * days - 1) * DAY_MS),
  );

  return {
    key,
    buckets,
    start,
    end,
    previousStart,
    previousEnd,
    previousDateFrom,
    dateFrom: buckets[0].key,
    dateTo: buckets[buckets.length - 1].key,
  };
}

function buildMonthWindow(now: Date): DashboardWindow {
  const today = todayInZone(now);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() + 1;

  const buckets: DashboardBucket[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const totalMonths = year * 12 + (month - 1) - offset;
    const bucketYear = Math.floor(totalMonths / 12);
    const bucketMonth = (totalMonths % 12) + 1;
    const nextMonthTotal = totalMonths + 1;
    const nextYear = Math.floor(nextMonthTotal / 12);
    const nextMonth = (nextMonthTotal % 12) + 1;
    buckets.push({
      key: monthKey(bucketYear, bucketMonth),
      label: monthLabel(bucketYear, bucketMonth),
      start: wallClockToInstant(
        { year: bucketYear, month: bucketMonth, day: 1, hours: 0, minutes: 0 },
        CINEMA_TIME_ZONE,
      ),
      end: wallClockToInstant(
        {
          year: nextYear,
          month: nextMonth,
          day: 1,
          hours: 0,
          minutes: 0,
        },
        CINEMA_TIME_ZONE,
      ),
    });
  }

  const start = buckets[0].start;
  // Previous 12 months end where the current window starts.
  const prevStartTotal = year * 12 + (month - 1) - 11 - 12;
  const prevStartYear = Math.floor(prevStartTotal / 12);
  const prevStartMonth = (prevStartTotal % 12) + 1;
  const previousStart = wallClockToInstant(
    {
      year: prevStartYear,
      month: prevStartMonth,
      day: 1,
      hours: 0,
      minutes: 0,
    },
    CINEMA_TIME_ZONE,
  );

  return {
    key: '12m',
    buckets,
    start,
    end: buckets[buckets.length - 1].end,
    previousStart,
    previousEnd: start,
    previousDateFrom: `${prevStartYear}-${pad2(prevStartMonth)}-01`,
    dateFrom: `${buckets[0].key}-01`,
    // Last cinema day of the current month (Date.UTC(y, m, 0) = last day of m).
    dateTo: `${year}-${pad2(month)}-${pad2(new Date(Date.UTC(year, month, 0)).getUTCDate())}`,
  };
}

/** All three reporting windows for one `now`, built once per request. */
export function buildDashboardWindows(now: Date = new Date()): {
  '7d': DashboardWindow;
  '30d': DashboardWindow;
  '12m': DashboardWindow;
} {
  return {
    '7d': buildDayWindow('7d', 7, now),
    '30d': buildDayWindow('30d', 30, now),
    '12m': buildMonthWindow(now),
  };
}

/** SQL `to_char` pattern matching a window's bucket keys. */
export function bucketDateFormat(window: DashboardWindow): string {
  return window.key === '12m' ? 'YYYY-MM' : 'YYYY-MM-DD';
}
