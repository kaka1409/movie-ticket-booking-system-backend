import { z } from 'zod';

const KpiPointSchema = z.object({
  label: z.string(),
  value: z.number(),
});

/**
 * One reporting window of a KPI card. `growthPercent` is null where no honest
 * previous-period comparison exists (pending payments snapshot).
 */
const KpiRangeDataSchema = z.object({
  value: z.number(),
  growthPercent: z.number().nullable(),
  series: z.array(KpiPointSchema),
});

const KpiOccupancyRangeSchema = z.object({
  ratePercent: z.number(),
  peakPercent: z.number(),
  differenceFromAverage: z.number(),
  totalSeats: z.number(),
  bookedSeats: z.number(),
  series: z.array(KpiPointSchema),
});

const rangeMap = <T extends z.ZodType>(schema: T) =>
  z.object({ '7d': schema, '30d': schema, '12m': schema });

const KpiSummarySchema = z.object({
  revenue: rangeMap(KpiRangeDataSchema),
  tickets: rangeMap(KpiRangeDataSchema),
  concessions: rangeMap(KpiRangeDataSchema),
  occupancy: rangeMap(KpiOccupancyRangeSchema),
  avgTicketPrice: rangeMap(KpiRangeDataSchema),
  attachRate: rangeMap(KpiRangeDataSchema),
  checkinRate: rangeMap(KpiRangeDataSchema),
  pendingPayments: rangeMap(KpiRangeDataSchema),
});

const AnalyticsPointSchema = z.object({
  label: z.string(),
  ticketRevenue: z.number(),
  fnbRevenue: z.number(),
  totalRevenue: z.number(),
  attendance: z.number(),
});

/**
 * `GET /admin/dashboard/metrics` — every KPI window plus the revenue &
 * attendance chart series for the three reporting ranges.
 */
export const DashboardMetricsResponseSchema = z.object({
  kpi: KpiSummarySchema,
  analytics: z.object({
    range7d: z.array(AnalyticsPointSchema),
    range30d: z.array(AnalyticsPointSchema),
    range12m: z.array(AnalyticsPointSchema),
  }),
});

export type DashboardMetricsResponse = z.output<
  typeof DashboardMetricsResponseSchema
>;
