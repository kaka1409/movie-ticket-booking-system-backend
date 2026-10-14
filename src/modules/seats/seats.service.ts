import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { buildSeatLabel, SeatSegmentRange } from 'src/common/utils/seat-label';
import {
  MAX_SEATS_PER_BOOKING,
  SEAT_HOLD_TTL_SECONDS,
} from 'src/common/constants/booking';
import { SeatHoldsService } from './seat-holds.service';

export type SeatMapCellKind = 'standard' | 'vip' | 'sweetbox';
export type SeatMapCellStatus = 'idle' | 'occupied';

export interface SeatMapCell {
  id: string;
  seatIds: string[];
  label: string;
  col: number;
  kind: SeatMapCellKind;
  status: SeatMapCellStatus;
  price: number;
  pairId?: string;
}

export interface SeatMapRow {
  label: string;
  segments: SeatMapCell[][];
}

export interface SeatMapResponse {
  showtimeId: string;
  rows: SeatMapRow[];
  seatPrices: { standard: number; vip: number; sweetbox: number };
  maxSeatsPerBooking: number;
  holdTtlSeconds: number;
}

@Injectable()
export class SeatsService {
  private readonly logger = new Logger(SeatsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly seatHolds: SeatHoldsService,
  ) {}

  /**
   * Sweetbox seat → config segment for labels (§4.1 parity). Single home
   * (ticket mapper shares it) so room-config changes can't drift.
   */
  async loadSweetboxSegments(
    roomId: string,
    rowLabels: string[],
  ): Promise<Map<string, SeatSegmentRange>> {
    const labels = [...new Set(rowLabels)];
    const configs = await this.prisma.roomSeatConfig.findMany({
      where: { roomId, rowLabel: { in: labels } },
      include: { seatType: true },
    });

    const segments = new Map<string, SeatSegmentRange>();
    for (const config of configs) {
      if (config.seatType.name !== 'SweetBox') continue;
      for (let n = config.segmentStart; n <= config.segmentEnd; n++) {
        segments.set(`${config.rowLabel}-${n}`, {
          segmentStart: config.segmentStart,
          segmentEnd: config.segmentEnd,
        });
      }
    }
    return segments;
  }

  /**
   * Seat map (§4.1): one cell per RoomSeatConfig segment (standard/VIP →
   * singles, sweetbox → one pair cell). `occupied` = reservation OR foreign
   * holds, excluding own holds (refresh-restore).
   */
  async getSeatMap(
    showtimeId: string,
    userId?: string,
  ): Promise<SeatMapResponse> {
    const showtime = await this.prisma.showtime.findUnique({
      where: { id: showtimeId },
      select: { id: true, roomId: true },
    });
    if (!showtime) {
      throw new NotFoundException('Showtime not found');
    }

    const [configs, seats, seatTypes, reservations] = await Promise.all([
      this.prisma.roomSeatConfig.findMany({
        where: { roomId: showtime.roomId },
        orderBy: [{ rowLabel: 'asc' }, { segmentStart: 'asc' }],
      }),
      this.prisma.seat.findMany({
        where: { roomId: showtime.roomId },
        include: { seatType: true },
        orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
      }),
      this.prisma.seatType.findMany(),
      this.prisma.seatReservation.findMany({
        where: {
          showtimeId,
          bookingId: { not: null },
        },
        select: { seatId: true },
      }),
    ]);

    // Holds best-effort here (committed rows still block; PUT /seat-holds
    // 503s when Redis down).
    const holdOwners = await this.seatHolds
      .getSeatHoldOwners(showtimeId)
      .catch(() => {
        this.logger.debug(
          `Redis unavailable — seat map for ${showtimeId} reflects committed bookings only`,
        );
        return new Map<string, string>();
      });

    const heldByOthers = new Set<string>();
    for (const [seatId, owner] of holdOwners) {
      if (userId && owner === userId) continue;
      heldByOthers.add(seatId);
    }

    const blocked = new Set([
      ...heldByOthers,
      ...reservations.map((r) => r.seatId),
    ]);

    const seatByKey = new Map(
      seats.map((seat) => [`${seat.rowLabel}-${seat.seatNumber}`, seat]),
    );

    const rows: SeatMapRow[] = [];
    const rowByLabel = new Map<string, SeatMapRow>();

    for (const config of configs) {
      let row = rowByLabel.get(config.rowLabel);
      if (!row) {
        row = { label: config.rowLabel, segments: [] };
        rowByLabel.set(config.rowLabel, row);
        rows.push(row);
      }

      const segmentSeats: typeof seats = [];
      for (let n = config.segmentStart; n <= config.segmentEnd; n++) {
        const seat = seatByKey.get(`${config.rowLabel}-${n}`);
        if (seat) segmentSeats.push(seat);
      }
      if (segmentSeats.length === 0) continue;

      const isPair = segmentSeats.some((s) => s.seatType.name === 'SweetBox');

      if (isPair && segmentSeats.length >= 2) {
        const primary = segmentSeats[0];
        row.segments.push([
          {
            id: primary.id,
            seatIds: segmentSeats.map((s) => s.id),
            label: buildSeatLabel(config.rowLabel, primary.seatNumber, {
              segmentStart: config.segmentStart,
              segmentEnd: config.segmentEnd,
            }),
            col: config.segmentStart,
            kind: 'sweetbox',
            status: segmentSeats.some((s) => blocked.has(s.id))
              ? 'occupied'
              : 'idle',
            price: segmentSeats.reduce(
              (sum, s) => sum + Number(s.seatType.basePrice),
              0,
            ),
            pairId: `${config.rowLabel}-${config.segmentStart}-${config.segmentEnd}`,
          },
        ]);
      } else {
        row.segments.push(
          segmentSeats.map((seat) => ({
            id: seat.id,
            seatIds: [seat.id],
            label: buildSeatLabel(seat.rowLabel, seat.seatNumber),
            col: seat.seatNumber,
            kind: seat.seatType.name.toLowerCase() as SeatMapCellKind,
            status: blocked.has(seat.id) ? 'occupied' : 'idle',
            price: Number(seat.seatType.basePrice),
          })),
        );
      }
    }

    const seatPrices = { standard: 0, vip: 0, sweetbox: 0 };
    for (const type of seatTypes) {
      const key = type.name.toLowerCase();
      if (key in seatPrices) {
        seatPrices[key as keyof typeof seatPrices] = Number(type.basePrice);
      }
    }

    return {
      showtimeId,
      rows,
      seatPrices,
      maxSeatsPerBooking: MAX_SEATS_PER_BOOKING,
      holdTtlSeconds: SEAT_HOLD_TTL_SECONDS,
    };
  }
}
