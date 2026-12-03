import type { AdminCinemaResponse } from '../schemas/admin-cinema.response.schema';
import type { AdminRoomResponse } from '../schemas/admin-cinema.response.schema';
import type { AdminSeatLayoutResponse } from '../schemas/admin-seat-layout.response.schema';

/**
 * Flattens Prisma `_count` payloads into the admin wire shape:
 * `_count.showtimes/_count.seats` become explicit integers per room.
 */
interface AdminRoomCountRow {
  id: string;
  name: string;
  nameVi?: string | null;
  cinemaId?: string;
  cinema?: { id: string; name: string };
  _count?: { showtimes: number; seats: number };
}

export function mapAdminRoom(row: AdminRoomCountRow): AdminRoomResponse {
  return {
    id: row.id,
    name: row.name,
    nameVi: row.nameVi ?? null,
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
  latitude: number | null;
  longitude: number | null;
  badge: string | null;
  rooms: AdminRoomCountRow[];
}

export function mapAdminCinema(row: AdminCinemaCountRow): AdminCinemaResponse {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    badge: row.badge ?? undefined,
    rooms: row.rooms.map(mapAdminRoom),
  };
}

interface AdminSeatConfigRow {
  rowLabel: string;
  segmentStart: number;
  segmentEnd: number;
  seatTypeId: string;
  seatType: { id: string; name: string };
}

interface AdminRoomIdentityRow {
  id: string;
  name: string;
  nameVi?: string | null;
  seatColumnCount?: number | null;
  cinemaId: string;
  cinema?: { id: string; name: string } | null;
}

/**
 * Groups the flat `RoomSeatConfig` rows by row label. Input order is the draw
 * order (repository sorts by row label, then by segment start), so grouping in
 * one pass keeps every row and every range where the operator put it.
 */
export function mapAdminSeatLayout(
  room: AdminRoomIdentityRow,
  configs: AdminSeatConfigRow[],
): AdminSeatLayoutResponse {
  const rows = new Map<string, AdminSeatLayoutResponse['rows'][number]>();

  for (const config of configs) {
    let row = rows.get(config.rowLabel);
    if (!row) {
      row = { rowLabel: config.rowLabel, segments: [] };
      rows.set(config.rowLabel, row);
    }

    row.segments.push({
      start: config.segmentStart,
      end: config.segmentEnd,
      seatTypeId: config.seatTypeId,
      seatTypeName: config.seatType.name,
    });
  }

  return {
    id: room.id,
    name: room.name,
    nameVi: room.nameVi ?? null,
    seatColumnCount: room.seatColumnCount ?? null,
    cinemaId: room.cinemaId,
    cinemaName: room.cinema?.name ?? '',
    rows: [...rows.values()],
  };
}
