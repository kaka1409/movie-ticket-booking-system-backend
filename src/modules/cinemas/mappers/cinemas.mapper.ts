import type { AdminCinemaResponse } from '../schemas/admin-cinema.response.schema';
import type { AdminRoomResponse } from '../schemas/admin-cinema.response.schema';

/**
 * Flattens Prisma `_count` payloads into the admin wire shape:
 * `_count.showtimes/_count.seats` become explicit integers per room.
 */
interface AdminRoomCountRow {
  id: string;
  name: string;
  cinemaId?: string;
  cinema?: { id: string; name: string };
  _count?: { showtimes: number; seats: number };
}

export function mapAdminRoom(row: AdminRoomCountRow): AdminRoomResponse {
  return {
    id: row.id,
    name: row.name,
    showtimes: row._count?.showtimes ?? 0,
    seats: row._count?.seats ?? 0,
    cinemaId: row.cinemaId ?? row.cinema?.id ?? '',
    cinemaName: row.cinema?.name ?? '',
  };
}

interface AdminCinemaCountRow {
  id: string;
  name: string;
  address: string;
  badge: string | null;
  rooms: AdminRoomCountRow[];
}

export function mapAdminCinema(row: AdminCinemaCountRow): AdminCinemaResponse {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    badge: row.badge ?? undefined,
    rooms: row.rooms.map(mapAdminRoom),
  };
}
