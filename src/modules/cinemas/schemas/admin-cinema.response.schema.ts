import { z } from 'zod';

/** Admin room row inside an admin cinema detail: booking-relevant counts. */
const AdminRoomRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
  showtimes: z.number().int(),
  seats: z.number().int(),
});

export const AdminCinemaResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  badge: z
    .string()
    .nullable()
    .transform((value) => value ?? undefined),
  rooms: z.array(AdminRoomRefSchema),
});

export type AdminCinemaResponse = z.infer<typeof AdminCinemaResponseSchema>;

/** Standalone room write answer (create/update/seat-layout share it). */
export const AdminRoomResponseSchema = AdminRoomRefSchema.extend({
  cinemaId: z.string(),
  cinemaName: z.string(),
});

export type AdminRoomResponse = z.infer<typeof AdminRoomResponseSchema>;
