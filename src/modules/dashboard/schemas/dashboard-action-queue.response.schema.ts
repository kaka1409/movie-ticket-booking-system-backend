import { z } from 'zod';

/** `GET /admin/dashboard/action-queue` — items needing an operator's attention. */
export const DashboardActionQueueResponseSchema = z.object({
  pendingPayments: z.number(),
  pendingRefunds: z.number(),
  awaitingTransfers: z.number(),
  deletedReviews: z.number(),
  bannedUsers: z.number(),
  asOf: z.string(),
});

export type DashboardActionQueue = z.output<
  typeof DashboardActionQueueResponseSchema
>;
