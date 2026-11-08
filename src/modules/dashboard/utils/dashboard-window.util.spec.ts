import {
  buildDashboardWindows,
  bucketDateFormat,
} from './dashboard-window.util';
import { todayInZone } from 'src/common/utils/time-zone';

// Fixed "now" inside the cinema day so assertions never depend on the machine.
const NOW = new Date('2026-11-07T04:00:00.000Z'); // 11:00 in Asia/Ho_Chi_Minh

describe('buildDashboardWindows', () => {
  const windows = buildDashboardWindows(NOW);

  it('builds 7 daily buckets for 7d ending today', () => {
    expect(windows['7d'].buckets).toHaveLength(7);
    expect(windows['7d'].buckets[0].key).toBe('2026-11-01');
    expect(windows['7d'].buckets[6].key).toBe('2026-11-07');
    expect(windows['7d'].dateFrom).toBe('2026-11-01');
    expect(windows['7d'].dateTo).toBe('2026-11-07');
    expect(windows['7d'].previousDateFrom).toBe('2026-10-25');
  });

  it('builds 30 daily buckets for 30d', () => {
    expect(windows['30d'].buckets).toHaveLength(30);
    expect(windows['30d'].buckets[0].key).toBe('2026-10-09');
    expect(windows['30d'].buckets[29].key).toBe('2026-11-07');
    expect(windows['30d'].previousDateFrom).toBe('2026-09-09');
  });

  it('builds 12 monthly buckets for 12m ending the current month', () => {
    expect(windows['12m'].buckets).toHaveLength(12);
    expect(windows['12m'].buckets[0].key).toBe('2025-12');
    expect(windows['12m'].buckets[11].key).toBe('2026-11');
    expect(windows['12m'].dateFrom).toBe('2025-12-01');
    expect(windows['12m'].dateTo).toBe('2026-11-30');
    expect(windows['12m'].previousDateFrom).toBe('2024-12-01');
  });

  it('chains previousEnd to the current window start', () => {
    for (const window of Object.values(windows)) {
      expect(window.previousEnd.getTime()).toBe(window.start.getTime());
      expect(window.previousStart.getTime()).toBeLessThan(
        window.start.getTime(),
      );
    }
  });

  it('keeps bucket instants inside their own key date', () => {
    const first = windows['7d'].buckets[0];
    // Cinema midnight of 2026-11-01 = 2026-10-31T17:00:00Z.
    expect(first.start.toISOString()).toBe('2026-10-31T17:00:00.000Z');
    expect(first.end.toISOString()).toBe('2026-11-01T17:00:00.000Z');
  });

  it('labels buckets dd/MM for day ranges and MM/yy for months', () => {
    expect(windows['7d'].buckets[6].label).toBe('07/11');
    expect(windows['12m'].buckets[11].label).toBe('11/26');
  });

  it('picks the SQL date format per range', () => {
    expect(bucketDateFormat(windows['7d'])).toBe('YYYY-MM-DD');
    expect(bucketDateFormat(windows['30d'])).toBe('YYYY-MM-DD');
    expect(bucketDateFormat(windows['12m'])).toBe('YYYY-MM');
  });

  it('todayInZone agrees with the fixed now', () => {
    expect(todayInZone(NOW).toISOString()).toBe('2026-11-07T00:00:00.000Z');
  });
});
