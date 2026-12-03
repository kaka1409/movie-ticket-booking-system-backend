import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class SeatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  getShowtimeRoom(showtimeId: string) {
    return this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      select: {
        id: true,
        roomId: true,
        room: { select: { seatColumnCount: true } },
      },
    });
  }

  /** Room segments for the given rows (sweetbox label lookup). */
  getRoomSeatConfigsByRows(roomId: string, rowLabels: string[]) {
    return this.prisma.roomSeatConfig.findMany({
      where: { roomId, rowLabel: { in: rowLabels } },
      include: { seatType: true },
    });
  }

  /** All room segments for the seat map, ordered for deterministic rows. */
  getRoomSeatConfigs(roomId: string) {
    return this.prisma.roomSeatConfig.findMany({
      where: { roomId },
      orderBy: [{ rowLabel: 'asc' }, { segmentStart: 'asc' }],
    });
  }

  getRoomSeatsWithType(roomId: string) {
    return this.prisma.seat.findMany({
      where: { roomId },
      include: { seatType: true },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
  }

  getRoomSeatIds(roomId: string, client: DatabaseClient = this.prisma) {
    return client.seat.findMany({
      where: { roomId },
      select: { id: true },
    });
  }

  getSeatTypes() {
    return this.prisma.seatType.findMany();
  }

  /** `_count` rides along so the catalog can warn before a delete. */
  private seatTypeWithUsage() {
    return {
      id: true,
      name: true,
      basePrice: true,
      _count: { select: { seats: true, seatConfigs: true } },
    } as const;
  }

  /** Admin catalog read: the room layout editor assigns one type per segment. */
  getSeatTypeCatalog() {
    return this.prisma.seatType.findMany({
      select: this.seatTypeWithUsage(),
      orderBy: { name: 'asc' },
    });
  }

  getSeatTypeById(id: string) {
    return this.prisma.seatType.findUnique({
      where: { id },
      select: this.seatTypeWithUsage(),
    });
  }

  getSeatTypeByName(name: string, excludeId?: string) {
    return this.prisma.seatType.findFirst({
      where: { name, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    });
  }

  createSeatType(data: { name: string; basePrice: number }) {
    return this.prisma.seatType.create({
      data,
      select: this.seatTypeWithUsage(),
    });
  }

  updateSeatTypeById(id: string, data: { name?: string; basePrice?: number }) {
    return this.prisma.seatType.update({
      where: { id },
      data,
      select: this.seatTypeWithUsage(),
    });
  }

  /** `Seat`/`RoomSeatConfig` FKs are Restrict — callers count usage first. */
  deleteSeatTypeById(id: string) {
    return this.prisma.seatType.delete({ where: { id } });
  }

  /** Committed reservations for a showtime; optionally narrowed to seat ids. */
  getCommittedReservations(
    showtimeId: string,
    seatIds?: string[],
    client: DatabaseClient = this.prisma,
  ) {
    return client.seatReservation.findMany({
      where: {
        showtimeId,
        ...(seatIds ? { seatId: { in: seatIds } } : {}),
      },
      select: { seatId: true },
    });
  }
}
