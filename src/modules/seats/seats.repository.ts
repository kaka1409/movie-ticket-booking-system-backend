import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import type { DatabaseClient } from 'src/common/types/database-client.type';

@Injectable()
export class SeatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findShowtimeRoom(showtimeId: string) {
    return this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      select: { id: true, roomId: true },
    });
  }

  /** Room segments for the given rows (sweetbox label lookup). */
  findRoomSeatConfigsByRows(roomId: string, rowLabels: string[]) {
    return this.prisma.roomSeatConfig.findMany({
      where: { roomId, rowLabel: { in: rowLabels } },
      include: { seatType: true },
    });
  }

  /** All room segments for the seat map, ordered for deterministic rows. */
  findRoomSeatConfigs(roomId: string) {
    return this.prisma.roomSeatConfig.findMany({
      where: { roomId },
      orderBy: [{ rowLabel: 'asc' }, { segmentStart: 'asc' }],
    });
  }

  findRoomSeatsWithType(roomId: string) {
    return this.prisma.seat.findMany({
      where: { roomId },
      include: { seatType: true },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
  }

  findRoomSeatIds(roomId: string, client: DatabaseClient = this.prisma) {
    return client.seat.findMany({
      where: { roomId },
      select: { id: true },
    });
  }

  findSeatTypes() {
    return this.prisma.seatType.findMany();
  }

  /** Committed reservations for a showtime; optionally narrowed to seat ids. */
  findCommittedReservations(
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
