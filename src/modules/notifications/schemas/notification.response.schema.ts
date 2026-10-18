import { z } from 'zod';

/**
 * Flat `notification` row → wire shape. Shared by the REST list and the
 * Socket.IO `notification:new` payload so both sides always agree.
 */
const NotificationRowSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string().nullable(),
  href: z.string().nullable(),
  actionLabel: z.string().nullable(),
  isRead: z.boolean(),
  meta: z.unknown().nullable(),
  createdAt: z.date(),
});

export const notificationResponseSchema = NotificationRowSchema.transform(
  (row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    href: row.href,
    actionLabel: row.actionLabel,
    isRead: row.isRead,
    meta: row.meta ?? null,
    createdAt: row.createdAt.toISOString(),
  }),
);

export type NotificationResponse = z.output<typeof notificationResponseSchema>;
