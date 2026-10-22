import { z } from 'zod';
import type { NotificationParams } from '../interfaces/notification-params.interface';
import { isNotificationCode, renderNotice } from '../utils/templates.util';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Flat `notification` row → wire shape. Shared by the REST list and the
 * Socket.IO `notification:new` payload so both sides always agree.
 */
const NotificationRowSchema = z.object({
  id: z.string(),
  type: z.string(),
  code: z.string().nullable().optional(),
  params: z.unknown().nullable().optional(),
  title: z.string(),
  message: z.string().nullable(),
  href: z.string().nullable(),
  actionLabel: z.string().nullable(),
  isRead: z.boolean(),
  meta: z.unknown().nullable(),
  createdAt: z.date(),
});

/** `params` is a free-form JSON column — anything unreadable degrades to "no display data". */
function asNotificationParams(value: unknown): NotificationParams {
  return typeof value === 'object' && value !== null ? value : {};
}

/**
 * Row → wire shape **for one locale**. A row carrying a known `code` re-renders
 * its text from `params`, so the same inbox reads in English or Vietnamese;
 * a row written before codes existed (or with an unknown one) falls back to the
 * text stored on the row, so old notices never render blank.
 */
export const makeNotificationResponseSchema = (lang: SupportedLocale) =>
  NotificationRowSchema.transform((row) => {
    const rendered =
      row.code && isNotificationCode(row.code)
        ? renderNotice(row.code, asNotificationParams(row.params), lang)
        : null;

    return {
      id: row.id,
      type: rendered ? rendered.type : row.type,
      title: rendered ? rendered.title : row.title,
      message: rendered ? rendered.message : row.message,
      href: rendered ? rendered.href : row.href,
      actionLabel: rendered ? rendered.actionLabel : row.actionLabel,
      isRead: row.isRead,
      meta: row.meta ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  });

export type NotificationResponse = z.output<
  ReturnType<typeof makeNotificationResponseSchema>
>;
