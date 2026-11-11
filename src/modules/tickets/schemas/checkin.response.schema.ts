import { z } from 'zod';

/** Gate response (contract §7) — `date` is `YYYY-MM-DD`, times are `HH:mm`. */
export const CheckinResponseSchema = z.object({
  ticketId: z.string(),
  bookingId: z.string(),
  status: z.literal('used'),
  usedAt: z.string(),
  ownerName: z.string(),
  movieTitle: z.string(),
  cinemaName: z.string(),
  roomName: z.string(),
  roomNameVi: z.string().nullable(),
  format: z.string(),
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  seatLabels: z.array(z.string()),
});

export type CheckinResponse = z.output<typeof CheckinResponseSchema>;
