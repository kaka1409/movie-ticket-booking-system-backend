import {
  HttpStatus,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { CinemasRepository } from './cinemas.repository';
import { CinemaWithRoomsResponseSchema } from './schemas/cinema.response.schema';
import {
  AdminCinemaResponseSchema,
  AdminRoomResponseSchema,
} from './schemas/admin-cinema.response.schema';
import { AdminSeatLayoutResponseSchema } from './schemas/admin-seat-layout.response.schema';
import {
  mapAdminCinema,
  mapAdminRoom,
  mapAdminSeatLayout,
} from './mappers/cinemas.mapper';
import { CreateCinemaDto } from './dto/create-cinema.dto';
import { UpdateCinemaDto } from './dto/update-cinema.dto';
import { CreateRoomDto } from './dto/create-room.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { SetSeatLayoutDto } from './dto/set-seat-layout.dto';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

/**
 * Admin management (booking-api-contract §4.13):
 * - delete cinema → 409 IN_USE when rooms exist (cascade would kill them);
 * - room create/delete writes must be showtime-free (409 ROOM_IN_USE);
 *   rename/move are always allowed — history travels with the room;
 * - the seat layout is the ONLY seat path: one transaction swaps RoomSeatConfig
 *   segments and re-derives the Seat rows, so seat ids rotate on regeneration
 *   (hence the zero-showtimes guard).
 */
@Injectable()
export class CinemasService {
  private readonly logger = new Logger(CinemasService.name);

  constructor(
    private readonly cinemasRepository: CinemasRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
  ) {}

  async getAllCinemas() {
    const cinemas = await this.cinemasRepository.getAllCinemasWithRooms();
    return CinemaWithRoomsResponseSchema.array().parse(cinemas);
  }

  async getCinemaById(id: string) {
    const cinema = await this.cinemasRepository.getCinemaById(id);
    if (!cinema) {
      throw new NotFoundException(`Cinema with id ${id} not found`);
    }

    return CinemaWithRoomsResponseSchema.parse(cinema);
  }

  // ─── Admin: cinemas ───────────────────────────────────────────

  async getAdminCinemas() {
    const cinemas = await this.cinemasRepository.getCinemasWithRoomCounts();
    return cinemas.map((row) =>
      AdminCinemaResponseSchema.parse(mapAdminCinema(row)),
    );
  }

  async createCinema(dto: CreateCinemaDto) {
    const created = await this.cinemasRepository.createCinema({
      name: dto.name,
      address: dto.address,
      ...(dto.latitude !== undefined && { latitude: dto.latitude }),
      ...(dto.longitude !== undefined && { longitude: dto.longitude }),
      ...(dto.badge !== undefined && { badge: dto.badge }),
    });

    await this.invalidateCinemaNamespaces();
    this.logger.log(`cinema created: id=${created.id} name=${created.name}`);

    return AdminCinemaResponseSchema.parse(mapAdminCinema(created));
  }

  async updateCinema(id: string, dto: UpdateCinemaDto) {
    await this.requireCinema(id);

    const updated = await this.cinemasRepository.updateCinemaById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.address !== undefined && { address: dto.address }),
      ...(dto.latitude !== undefined && { latitude: dto.latitude }),
      ...(dto.longitude !== undefined && { longitude: dto.longitude }),
      ...(dto.badge !== undefined && { badge: dto.badge }),
    });

    await this.invalidateCinemaNamespaces();
    this.logger.log(`cinema updated: id=${updated.id}`);

    return AdminCinemaResponseSchema.parse(mapAdminCinema(updated));
  }

  async deleteCinema(id: string) {
    const cinema = await this.requireCinema(id);

    const roomCount = await this.cinemasRepository.countRoomsByCinema(id);
    if (roomCount > 0) {
      throw new AppException({
        code: ERROR_CODES.IN_USE,
        message: `Cinema still has ${roomCount} room(s) — delete the rooms first`,
        status: HttpStatus.CONFLICT,
      });
    }

    await this.cinemasRepository.deleteCinemaById(id);
    await this.invalidateCinemaNamespaces();
    this.logger.log(`cinema deleted: id=${id}`);

    return { id, name: cinema.name, deleted: true };
  }

  // ─── Admin: rooms ─────────────────────────────────────────────

  async getRoom(id: string) {
    const room = await this.requireRoomRow(id);

    return AdminRoomResponseSchema.parse(mapAdminRoom(room));
  }

  async createRoom(dto: CreateRoomDto) {
    const cinema = await this.cinemasRepository.getCinemaNameById(dto.cinemaId);
    if (!cinema) {
      throw new NotFoundException(`Cinema with id ${dto.cinemaId} not found`);
    }

    const created = await this.cinemasRepository.createRoom({
      name: dto.name,
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi?.trim() || null }),
      cinema: { connect: { id: dto.cinemaId } },
    });

    await this.invalidateCinemaNamespaces();
    this.logger.log(`room created: id=${created.id} cinema=${cinema.id}`);

    return AdminRoomResponseSchema.parse(mapAdminRoom(created));
  }

  async updateRoom(id: string, dto: UpdateRoomDto) {
    await this.requireRoomRow(id);

    if (dto.cinemaId !== undefined) {
      const cinema = await this.cinemasRepository.getCinemaNameById(
        dto.cinemaId,
      );
      if (!cinema) {
        throw new NotFoundException(`Cinema with id ${dto.cinemaId} not found`);
      }
    }

    const updated = await this.cinemasRepository.updateRoomById(id, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.nameVi !== undefined && { nameVi: dto.nameVi?.trim() || null }),
      ...(dto.cinemaId !== undefined && {
        cinema: { connect: { id: dto.cinemaId } },
      }),
    });

    await this.invalidateCinemaNamespaces();
    this.logger.log(`room updated: id=${updated.id}`);

    return AdminRoomResponseSchema.parse(mapAdminRoom(updated));
  }

  async deleteRoom(id: string) {
    await this.requireRoomRow(id);

    const showtimes = await this.cinemasRepository.countRoomShowtimes(id);
    if (showtimes > 0) {
      throw new AppException({
        code: ERROR_CODES.ROOM_IN_USE,
        message: `Room still has ${showtimes} showtime(s) — remove the schedule first`,
        status: HttpStatus.CONFLICT,
      });
    }

    await this.cinemasRepository.deleteRoomById(id);
    await this.invalidateCinemaNamespaces();
    this.logger.log(`room deleted: id=${id}`);

    return { id, deleted: true };
  }

  // ─── Admin: seat layout (the ONLY seat path) ──────────────────

  async setSeatLayout(roomId: string, dto: SetSeatLayoutDto) {
    await this.requireRoomRow(roomId);

    const showtimes = await this.cinemasRepository.countRoomShowtimes(roomId);
    if (showtimes > 0) {
      throw new AppException({
        code: ERROR_CODES.ROOM_IN_USE,
        message: `Room has ${showtimes} showtime(s) — layouts are frozen once scheduled`,
        status: HttpStatus.CONFLICT,
      });
    }

    const rows = dto.rows ?? [];
    const seatTypes = await this.cinemasRepository.getSeatTypes();
    const seatTypesById = new Map(seatTypes.map((type) => [type.id, type]));

    const segments: {
      rowLabel: string;
      segmentStart: number;
      segmentEnd: number;
      seatTypeId: string;
    }[] = [];
    const seats: {
      rowLabel: string;
      seatNumber: number;
      seatTypeId: string;
    }[] = [];
    const seenSeat = new Set<string>();

    for (const row of rows) {
      for (const segment of row.segments.sort((a, b) => a.start - b.start)) {
        if (segment.end < segment.start) {
          throw new AppException({
            code: ERROR_CODES.VALIDATION_ERROR,
            message: `Row ${row.rowLabel}: segment end ${segment.end} is before start ${segment.start}`,
            status: HttpStatus.BAD_REQUEST,
          });
        }
        if (!seatTypesById.has(segment.seatTypeId)) {
          throw new AppException({
            code: ERROR_CODES.VALIDATION_ERROR,
            message: `Unknown seat type ${segment.seatTypeId}`,
            status: HttpStatus.BAD_REQUEST,
          });
        }

        segments.push({
          rowLabel: row.rowLabel,
          segmentStart: segment.start,
          segmentEnd: segment.end,
          seatTypeId: segment.seatTypeId,
        });

        for (let n = segment.start; n <= segment.end; n += 1) {
          const key = `${row.rowLabel}-${n}`;
          if (seenSeat.has(key)) {
            throw new AppException({
              code: ERROR_CODES.VALIDATION_ERROR,
              message: `Seat ${row.rowLabel}-${n} appears in two segments`,
              status: HttpStatus.BAD_REQUEST,
            });
          }
          seenSeat.add(key);
          seats.push({
            rowLabel: row.rowLabel,
            seatNumber: n,
            seatTypeId: segment.seatTypeId,
          });
        }
      }
    }

    await this.cinemasRepository.withTransaction(async (client) => {
      await this.cinemasRepository.replaceRoomLayout(
        roomId,
        segments,
        seats,
        client,
      );
      // The grid width travels with the layout: gaps are only meaningful next
      // to the column count they were painted against. An omitted count resets
      // to NULL (legacy render path) rather than keeping a stale value.
      await this.cinemasRepository.setRoomSeatColumnCount(
        roomId,
        dto.seatColumnCount ?? null,
        client,
      );
    });

    await this.invalidateCinemaNamespaces();
    this.logger.log(
      `seat layout set: room=${roomId} rows=${rows.length} seats=${seats.length}`,
    );

    // Same shape as the GET: the editor re-seeds straight from the write answer.
    return this.getSeatLayout(roomId);
  }

  /**
   * Current layout in the exact payload the write takes, so the editor can
   * round-trip. A room that never had a layout answers `rows: []` — the room
   * exists, it simply has no seats yet (404 stays reserved for unknown ids).
   */
  async getSeatLayout(roomId: string) {
    const room = await this.requireRoomRow(roomId);
    const configs = await this.cinemasRepository.getRoomSeatLayout(roomId);

    return AdminSeatLayoutResponseSchema.parse(
      mapAdminSeatLayout(room, configs),
    );
  }

  // ─── helpers ─────────────────────────────────────────────────

  private async requireCinema(id: string) {
    const cinema = await this.cinemasRepository.getCinemaWithRoomCounts(id);
    if (!cinema) {
      throw new NotFoundException(`Cinema with id ${id} not found`);
    }
    return cinema;
  }

  private async requireRoomRow(roomId: string) {
    const room = await this.cinemasRepository.getRoomWithCounts(roomId);
    if (!room) {
      throw new NotFoundException(`Room with id ${roomId} not found`);
    }
    return room;
  }

  /** A cinema/room rename rewrites denormalised names on movies/showtimes responses. */
  private invalidateCinemaNamespaces(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces(
      'cinemas',
      'showtimes',
      'movies',
    );
  }
}
