import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class CinemasRepository {
  constructor(private readonly prisma: PrismaService) {}

  withTransaction<T>(fn: (client: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(fn);
  }

  getAllCinemasWithRooms() {
    return this.prisma.cinema.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
        badge: true,
        rooms: {
          select: {
            id: true,
            name: true,
            nameVi: true,
          },
        },
      },
    });
  }

  getCinemaById(id: string) {
    return this.prisma.cinema.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
        badge: true,
        rooms: {
          select: {
            id: true,
            name: true,
            nameVi: true,
          },
        },
      },
    });
  }

  // ─── Admin management ─────────────────────────────────────────

  getCinemasWithRoomCounts() {
    return this.prisma.cinema.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
        badge: true,
        rooms: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            nameVi: true,
            _count: {
              select: { showtimes: true, seats: true },
            },
          },
        },
      },
    });
  }

  getCinemaWithRoomCounts(id: string) {
    return this.prisma.cinema.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
        badge: true,
        rooms: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            nameVi: true,
            _count: {
              select: { showtimes: true, seats: true },
            },
          },
        },
      },
    });
  }

  createCinema(data: Prisma.CinemaCreateInput) {
    return this.prisma.cinema.create({
      data,
      select: this.ADMIN_CINEMA_SELECT,
    });
  }

  updateCinemaById(id: string, data: Prisma.CinemaUpdateInput) {
    return this.prisma.cinema.update({
      where: { id },
      data,
      select: this.ADMIN_CINEMA_SELECT,
    });
  }

  deleteCinemaById(id: string) {
    return this.prisma.cinema.delete({ where: { id } });
  }

  countRoomsByCinema(cinemaId: string) {
    return this.prisma.room.count({ where: { cinemaId } });
  }

  // ─── Rooms ────────────────────────────────────────────────────

  getRoomWithCounts(roomId: string) {
    return this.prisma.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        name: true,
        nameVi: true,
        seatColumnCount: true,
        cinemaId: true,
        cinema: { select: { id: true, name: true } },
        _count: { select: { showtimes: true, seats: true } },
      },
    });
  }

  getCinemaNameById(cinemaId: string) {
    return this.prisma.cinema.findUnique({
      where: { id: cinemaId },
      select: { id: true, name: true },
    });
  }

  createRoom(
    data: Prisma.RoomCreateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.room.create({
      data,
      include: { cinema: { select: { id: true, name: true } } },
    });
  }

  updateRoomById(
    id: string,
    data: Prisma.RoomUpdateInput,
    client: DatabaseClient = this.prisma,
  ) {
    return client.room.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        nameVi: true,
        cinemaId: true,
        cinema: { select: { id: true, name: true } },
        _count: { select: { showtimes: true, seats: true } },
      },
    });
  }

  deleteRoomById(id: string, client: DatabaseClient = this.prisma) {
    return client.room.delete({ where: { id } });
  }

  countRoomShowtimes(roomId: string) {
    return this.prisma.showtime.count({ where: { roomId } });
  }

  getSeatTypes() {
    return this.prisma.seatType.findMany({ select: { id: true, name: true } });
  }

  /** Current layout of one room, in draw order: rows first, then ranges. */
  getRoomSeatLayout(roomId: string) {
    return this.prisma.roomSeatConfig.findMany({
      where: { roomId },
      orderBy: [{ rowLabel: 'asc' }, { segmentStart: 'asc' }],
      include: { seatType: { select: { id: true, name: true } } },
    });
  }

  /**
   * Replace the whole room layout in the caller's transaction: swap the
   * `RoomSeatConfig` segments, then re-derive the `Seat` rows from them.
   * Both tables cascade from the room on delete anyway, but an explicit wipe
   * keeps regeneration the single entry point.
   */
  async replaceRoomLayout(
    roomId: string,
    segments: {
      rowLabel: string;
      segmentStart: number;
      segmentEnd: number;
      seatTypeId: string;
    }[],
    seats: { rowLabel: string; seatNumber: number; seatTypeId: string }[],
    client: Prisma.TransactionClient,
  ): Promise<void> {
    // Interactive transactions run on one connection — queries must be
    // sequential, and createMany collapses each batch into one round-trip.
    await client.roomSeatConfig.deleteMany({ where: { roomId } });
    await client.seat.deleteMany({ where: { roomId } });
    if (segments.length > 0) {
      await client.roomSeatConfig.createMany({
        data: segments.map((segment) => ({
          roomId,
          rowLabel: segment.rowLabel,
          segmentStart: segment.segmentStart,
          segmentEnd: segment.segmentEnd,
          seatTypeId: segment.seatTypeId,
        })),
      });
    }
    if (seats.length > 0) {
      await client.seat.createMany({
        data: seats.map((seat) => ({
          roomId,
          rowLabel: seat.rowLabel,
          seatNumber: seat.seatNumber,
          seatTypeId: seat.seatTypeId,
        })),
      });
    }
  }

  /**
   * Persist the editor's grid width next to the layout swap — same transaction,
   * so a room never carries segments under a stale column count.
   */
  setRoomSeatColumnCount(
    roomId: string,
    seatColumnCount: number | null,
    client: Prisma.TransactionClient,
  ) {
    return client.room.update({
      where: { id: roomId },
      data: { seatColumnCount },
    });
  }

  private readonly ADMIN_CINEMA_SELECT = {
    id: true,
    name: true,
    address: true,
    latitude: true,
    longitude: true,
    badge: true,
    rooms: {
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        nameVi: true,
        _count: { select: { showtimes: true, seats: true } },
      },
    },
  } as const satisfies Prisma.CinemaSelect;
}
