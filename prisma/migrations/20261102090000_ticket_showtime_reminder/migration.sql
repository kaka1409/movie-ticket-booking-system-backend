-- One-time reminder before the showtime: `reminder_sent_at` is the dedupe key
-- for `TicketsService.sendShowtimeReminders`, claimed with a conditional
-- `updateMany` so several instances cannot send it twice.
ALTER TABLE "ticket" ADD COLUMN "reminder_sent_at" timestamptz;
