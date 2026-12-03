import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SeatsRepository } from '../seats.repository';
import { buildSeatLabel, SeatSegmentRange } from 'src/common/utils/seat-label';
import {
  MAX_SEATS_PER_BOOKING,
  SEAT_HOLD_TTL_SECONDS,
} from 'src/common/constants/booking';
import { SeatHoldsService } from './seat-holds.service';
import { SeatTypeResponseSchema } from '../schemas/seat-type.response.schema';
import type { SeatMapResponse } from '../interfaces/seat-map-response.interface';
import type { SeatMapRow } from '../interfaces/seat-map-row.interface';
import type { SeatMapCellKind } from '../types/seat-map-cell-kind.type';
import type { CreateSeatTypeDto } from '../dto/create-seat-type.dto';
import type { UpdateSeatTypeDto } from '../dto/update-seat-type.dto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { requireNotInUse } from 'src/common/utils/in-use.util';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

type SeatTypeWithUsage = {
  id: string;
  name: string;
  basePrice: unknown;
  _count: { seats: number; seatConfigs: number };
};

@Injectable()
export class SeatsService {
  private readonly logger = new Logger(SeatsService.name);

  constructor(
    private readonly seatsRepository: SeatsRepository,
    private readonly seatHolds: SeatHoldsService,
    private readonly cacheInvalidation: CacheInvalidationService,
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
    const configs = await this.seatsRepository.getRoomSeatConfigsByRows(
      roomId,
      labels,
    );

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

  /** Admin catalog: every seat type the room layout editor can assign. */
  async getSeatTypeCatalog() {
    const seatTypes = await this.seatsRepository.getSeatTypeCatalog();
    return seatTypes.map((row) => this.toSeatTypeResponse(row));
  }

  async createSeatType(dto: CreateSeatTypeDto) {
    await this.requireSeatTypeNameAvailable(dto.name);

    const created = await this.seatsRepository.createSeatType({
      name: dto.name,
      basePrice: dto.basePrice,
    });

    await this.invalidateSeatTypeNamespaces();
    this.logger.log(`seat type created: id=${created.id} name=${created.name}`);

    return this.toSeatTypeResponse(created);
  }

  async updateSeatType(id: string, dto: UpdateSeatTypeDto) {
    const existing = await this.requireSeatType(id);

    if (dto.name !== undefined && dto.name !== existing.name) {
      await this.requireSeatTypeNameAvailable(dto.name, id);
    }

    const updated = await this.seatsRepository.updateSeatTypeById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.basePrice !== undefined && { basePrice: dto.basePrice }),
    });

    await this.invalidateSeatTypeNamespaces();
    this.logger.log(`seat type updated: id=${id} name=${updated.name}`);

    return this.toSeatTypeResponse(updated);
  }

  async deleteSeatType(id: string) {
    const existing = await this.requireSeatType(id);

    const usage = existing._count.seats + existing._count.seatConfigs;
    requireNotInUse(usage, 'Seat type');

    await this.seatsRepository.deleteSeatTypeById(id);
    await this.invalidateSeatTypeNamespaces();
    this.logger.log(`seat type deleted: id=${id}`);

    return { id, deleted: true };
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
    const showtime = await this.seatsRepository.getShowtimeRoom(showtimeId);
    if (!showtime) {
      throw new NotFoundException('Showtime not found');
    }

    const [configs, seats, seatTypes, reservations] = await Promise.all([
      this.seatsRepository.getRoomSeatConfigs(showtime.roomId),
      this.seatsRepository.getRoomSeatsWithType(showtime.roomId),
      this.seatsRepository.getSeatTypes(),
      this.seatsRepository.getCommittedReservations(showtimeId),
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
      seatColumnCount: showtime.room.seatColumnCount,
      seatPrices,
      maxSeatsPerBooking: MAX_SEATS_PER_BOOKING,
      holdTtlSeconds: SEAT_HOLD_TTL_SECONDS,
    };
  }

  // ─── seat-type admin helpers ─────────────────────────────────

  private toSeatTypeResponse(row: SeatTypeWithUsage) {
    return SeatTypeResponseSchema.parse({
      id: row.id,
      name: row.name,
      basePrice: row.basePrice,
      seatCount: row._count.seats,
      configCount: row._count.seatConfigs,
    });
  }

  private async requireSeatType(id: string) {
    const seatType = await this.seatsRepository.getSeatTypeById(id);
    if (!seatType) {
      throw new NotFoundException(`Seat type with id ${id} not found`);
    }
    return seatType;
  }

  private async requireSeatTypeNameAvailable(name: string, excludeId?: string) {
    const existing = await this.seatsRepository.getSeatTypeByName(
      name,
      excludeId,
    );
    if (existing) {
      throw new AppException({
        code: ERROR_CODES.CONFLICT,
        message: `Seat type "${name}" already exists`,
        status: HttpStatus.CONFLICT,
      });
    }
  }

  /** Name→kind mapping + prices surface in seat maps and showtime seat views. */
  private invalidateSeatTypeNamespaces(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('showtimes', 'cinemas');
  }
}
