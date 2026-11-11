import { z } from 'zod';
import { PaymentMethod, PaymentStatus } from 'src/generated/prisma/client';

/** `GET /admin/dashboard/live-bookings` — recent order feed row. */
export const DashboardLiveBookingSchema = z.object({
  id: z.string(),
  bookingCode: z.string(),
  customerName: z.string(),
  customerPhone: z.string().nullable(),
  customerAvatarUrl: z.string().nullable(),
  movieTitle: z.string(),
  moviePosterUrl: z.string().nullable(),
  cinemaName: z.string(),
  roomName: z.string(),
  roomNameVi: z.string().nullable(),
  showtime: z.object({
    date: z.string(),
    startTime: z.string(),
  }),
  seatCount: z.number(),
  comboCount: z.number(),
  totalAmount: z.number(),
  paymentMethod: z.enum(PaymentMethod).nullable(),
  paymentStatus: z.enum(PaymentStatus).nullable(),
  status: z.enum(['paid', 'holding', 'cancelled']),
  createdAt: z.string(),
});

export const DashboardLiveBookingsResponseSchema = z.array(
  DashboardLiveBookingSchema,
);

export type DashboardLiveBooking = z.output<typeof DashboardLiveBookingSchema>;
