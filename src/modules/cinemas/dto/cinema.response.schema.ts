import { z } from 'zod';

/**
 * Cinema with rooms for `GET /cinemas` and `GET /cinemas/:id` — both
 * endpoints return the same shape (the service previously hand-mapped the
 * same literal twice).
 *
 * `badge` falls back to `''` and `roomCount` derives from `rooms.length`,
 * matching the old mapper.
 */
const RoomRefRowSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const CinemaWithRoomsRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  badge: z.string().nullable(),
  rooms: z.array(RoomRefRowSchema),
});

export const CinemaWithRoomsResponseSchema = CinemaWithRoomsRowSchema.transform(
  (cinema) => ({
    id: cinema.id,
    name: cinema.name,
    address: cinema.address,
    badge: cinema.badge ?? '',
    roomCount: cinema.rooms.length,
    rooms: cinema.rooms,
  }),
);

export type CinemaWithRoomsResponse = z.output<
  typeof CinemaWithRoomsResponseSchema
>;
