import { z } from 'zod';

/** Cinema+rooms for GET /cinemas and GET /cinemas/:id (same shape). badge→'', roomCount=rooms.length. */
const RoomRefRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
});

const CinemaWithRoomsRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  badge: z.string().nullable(),
  rooms: z.array(RoomRefRowSchema),
});

export const CinemaWithRoomsResponseSchema = CinemaWithRoomsRowSchema.transform(
  (cinema) => ({
    id: cinema.id,
    name: cinema.name,
    address: cinema.address,
    latitude: cinema.latitude,
    longitude: cinema.longitude,
    badge: cinema.badge ?? '',
    roomCount: cinema.rooms.length,
    rooms: cinema.rooms,
  }),
);

export type CinemaWithRoomsResponse = z.output<
  typeof CinemaWithRoomsResponseSchema
>;
