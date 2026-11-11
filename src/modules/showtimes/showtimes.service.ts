import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import {
  HttpStatus,
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { CreateShowtimeDto } from './dto/create-showtime.dto';
import { UpdateShowtimeDto } from './dto/update-showtime.dto';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { GetShowtimeDatesDto } from './dto/get-showtime-dates.dto';
import { ShowtimesRepository } from './showtimes.repository';
import {
  ShowtimeDetailResponseSchema,
  ShowtimeSlotResponseSchema,
} from './schemas/showtime.response.schema';
import { AdminShowtimeResponseSchema } from './schemas/admin-showtime.response.schema';
import { toShowtimeDateOption } from './mappers/showtimes.mapper';
import { resolveLocale } from 'src/common/utils/locale';
import {
  isShowtimeInFuture,
  combineDateAndTime,
  getShowtimeStart,
  getShowtimeEnd,
} from 'src/common/utils/showtime-time';
import { todayInZone } from 'src/common/utils/time-zone';
import { formatTime } from 'src/common/utils/format-time';
import { computeShowtimeEndTime } from './utils/showtime-end-time.util';
import { parseWallClock } from './utils/parse-wall-clock.util';
import {
  buildProgramCandidates,
  classifyProgramMovie,
  getSlotTemplate,
  PROGRAM_SLOT_TEMPLATES,
  type ProgramMovie,
  type ProgramRoomInput,
} from './utils/showtime-programming.util';
import type { GroupedShowtimeCinema } from './interfaces/grouped-showtime-cinema.interface';
import type {
  AdminScheduleCinema,
  AdminScheduleResult,
  AdminScheduleRoom,
  AdminScheduleSlot,
} from './interfaces/admin-schedule.interface';
import type { AdminShowtimeSeatsResult } from './interfaces/admin-showtime-seats.interface';
import type { AdminSeedShowtimesResult } from './interfaces/admin-seed-result.interface';
import type { SeedShowtimesDto } from './dto/seed-showtimes.dto';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';
import { SeatHoldsService } from '../seats/services/seat-holds.service';

/**
 * Admin write rules (see booking-api-contract): `PATCH` refuses a showtime
 * that still has live bookings (pending/paid), `DELETE` refuses one with ANY
 * booking history, and every write of room+time is re-validated against the
 * DB `showtime_room_no_overlap` arbiter — the service mirrors it with the
 * same instant math (`getShowtimeStart`/`getShowtimeEnd`) so conflicts are a
 * clean 409 before the EXCLUDE sees them.
 */
@Injectable()
export class ShowtimesService {
  private readonly logger = new Logger(ShowtimesService.name);

  constructor(
    private readonly showtimesRepository: ShowtimesRepository,
    private readonly cacheInvalidation: CacheInvalidationService,
    private readonly seatHolds: SeatHoldsService,
  ) {}

  async getShowtimesGroupedByCinema(query: GetShowtimesDto) {
    const movie = await this.showtimesRepository.getMovieDetailBySlug(
      query.movieSlug,
    );

    if (!movie) {
      throw new NotFoundException(
        `Movie with slug ${query.movieSlug} not found`,
      );
    }

    const showtimes = await this.showtimesRepository.getShowtimesByMovieAndDate(
      movie.id,
      query.date,
      query.cinemaId,
    );

    const cinemaMap = new Map<string, GroupedShowtimeCinema>();

    for (const showtime of showtimes) {
      const cinema = showtime.room.cinema;
      const slot = ShowtimeSlotResponseSchema.parse(showtime);

      const isAvailable = isShowtimeInFuture(showtime);

      let cinemaGroup = cinemaMap.get(cinema.id);
      if (!cinemaGroup) {
        cinemaGroup = {
          id: cinema.id,
          name: cinema.name,
          address: cinema.address,
          latitude: cinema.latitude,
          longitude: cinema.longitude,
          badge: cinema.badge ?? '',
          showtimes: [],
        };
        cinemaMap.set(cinema.id, cinemaGroup);
      }

      cinemaGroup.showtimes.push({ ...slot, isAvailable });
    }

    return {
      date: query.date,
      movie: {
        id: movie.id,
        title: movie.title,
        slug: movie.slug,
        posterUrl: movie.posterUrl ?? undefined,
        duration: movie.duration ?? 0,
        ageRating: movie.ageRating?.name ?? '',
      },
      cinemas: Array.from(cinemaMap.values()),
    };
  }

  async getAvailableDatesByMovieSlug(query: GetShowtimeDatesDto) {
    const movie = await this.showtimesRepository.getMovieDetailBySlug(
      query.movieSlug,
    );

    if (!movie) {
      throw new NotFoundException(
        `Movie with slug ${query.movieSlug} not found`,
      );
    }

    const today = todayInZone();

    const records = await this.showtimesRepository.getShowtimeDatesByMovie(
      movie.id,
      today,
    );

    return records.map((record) =>
      toShowtimeDateOption(record, resolveLocale(query.lang)),
    );
  }

  async getShowtimeById(id: string) {
    const showtime = await this.showtimesRepository.getShowtimeById(id);

    if (!showtime) {
      throw new NotFoundException(`Showtime with id ${id} not found`);
    }

    const detail = ShowtimeDetailResponseSchema.parse(showtime);
    return {
      ...detail,
      isAvailable: isShowtimeInFuture(showtime),
    };
  }

  // ─── Admin write paths ────────────────────────────────────────

  async createShowtime(dto: CreateShowtimeDto) {
    const movie = await this.requireSchedulableMovie(dto.movieSlug);
    const room = await this.requireRoom(dto.roomId);
    await this.requireActiveFormat(dto.formatId);

    const date = new Date(`${dto.date}T00:00:00.000Z`);
    const startTimeClock = parseWallClock(dto.startTime);
    const endTimeClock = this.requireEndTimeClock(
      startTimeClock,
      movie.duration,
      dto.movieSlug,
    );

    this.assertFutureStart(combineDateAndTime(date, startTimeClock));
    await this.assertRoomFree(room.id, date, startTimeClock, endTimeClock);

    const created = await this.showtimesRepository
      .createShowtime({
        movie: { connect: { id: movie.id } },
        room: { connect: { id: room.id } },
        format: { connect: { id: dto.formatId } },
        date,
        startTime: startTimeClock,
        endTime: endTimeClock,
      })
      .catch((error) => {
        throw this.toOverlapError(error);
      });

    await this.invalidateShowtimeNamespaces();
    this.logger.log(
      `showtime created: id=${created.id} movie=${dto.movieSlug} ${dto.date} ${dto.startTime}`,
    );

    return this.toAdminShowtime(created);
  }

  async updateShowtime(id: string, dto: UpdateShowtimeDto) {
    const row = await this.showtimesRepository.getShowtimeRowById(id);
    if (!row) {
      throw new NotFoundException(`Showtime with id ${id} not found`);
    }

    const edits = Object.values(dto).some((value) => value !== undefined);
    if (!edits) {
      throw new BadRequestException('Provide a field to update');
    }

    const liveBookings =
      await this.showtimesRepository.countEditedBookingsByShowtime(id);
    if (liveBookings > 0) {
      throw new AppException({
        code: ERROR_CODES.SHOWTIME_IN_USE,
        message: `Showtime has ${liveBookings} live booking(s) — only cancelled/expired history may remain`,
        status: HttpStatus.CONFLICT,
      });
    }

    const movie = dto.movieSlug
      ? await this.requireSchedulableMovie(dto.movieSlug)
      : row.movie;
    const roomId = dto.roomId ?? row.roomId;
    if (dto.roomId) {
      const room = await this.requireRoom(dto.roomId);
      if (room.id === row.roomId) {
        throw new BadRequestException('Room is unchanged');
      }
    }
    if (dto.formatId) {
      await this.requireActiveFormat(dto.formatId);
    }

    const date = dto.date ? new Date(`${dto.date}T00:00:00.000Z`) : row.date;
    const startTimeClock = dto.startTime
      ? parseWallClock(dto.startTime)
      : row.startTime;
    const endTimeClock = this.requireEndTimeClock(
      startTimeClock,
      movie.duration,
      'showtime',
    );

    this.assertFutureStart(combineDateAndTime(date, startTimeClock));
    await this.assertRoomFree(roomId, date, startTimeClock, endTimeClock, id);

    const updated = await this.showtimesRepository
      .updateShowtimeById(id, {
        ...(dto.movieSlug !== undefined && {
          movie: { connect: { id: movie.id } },
        }),
        ...(dto.roomId !== undefined && {
          room: { connect: { id: dto.roomId } },
        }),
        ...(dto.formatId !== undefined && {
          format: { connect: { id: dto.formatId } },
        }),
        date,
        startTime: startTimeClock,
        endTime: endTimeClock,
      })
      .catch((error) => {
        throw this.toOverlapError(error);
      });

    await this.invalidateShowtimeNamespaces();
    this.logger.log(
      `showtime updated: id=${id} ${date.toISOString().slice(0, 10)} ${formatTime(startTimeClock)}-${formatTime(endTimeClock)}`,
    );

    return this.toAdminShowtime(updated);
  }

  async deleteShowtime(id: string) {
    const row = await this.showtimesRepository.getShowtimeRowById(id);
    if (!row) {
      throw new NotFoundException(`Showtime with id ${id} not found`);
    }

    const anyBookings =
      await this.showtimesRepository.countAllBookingsByShowtime(id);
    if (anyBookings > 0) {
      throw new AppException({
        code: ERROR_CODES.SHOWTIME_IN_USE,
        message: `Showtime has ${anyBookings} booking row(s) — booking history is never destroyed`,
        status: HttpStatus.CONFLICT,
      });
    }

    await this.showtimesRepository.deleteShowtimeById(id);
    await this.invalidateShowtimeNamespaces();
    this.logger.log(`showtime deleted: id=${id} movie=${row.movie.slug}`);

    return { id, deleted: true };
  }

  // ─── Admin schedule board ───────────────────────────────────

  /** Day-first hierarchy: cinemas → rooms → showtimes with seat occupancy. */
  async getAdminSchedule(date: string): Promise<AdminScheduleResult> {
    const day = new Date(`${date}T00:00:00.000Z`);
    const rows = await this.showtimesRepository.getScheduleShowtimes(day);
    const counts = await this.showtimesRepository.getShowtimeSeatCounts(
      rows.map((row) => row.id),
    );
    const countById = new Map(counts.map((row) => [row.showtimeId, row]));
    const now = new Date();

    const cinemas = new Map<string, AdminScheduleCinema>();
    const rooms = new Map<string, AdminScheduleRoom>();

    for (const row of rows) {
      const cinema = row.room.cinema;
      let cinemaGroup = cinemas.get(cinema.id);
      if (!cinemaGroup) {
        cinemaGroup = {
          id: cinema.id,
          name: cinema.name,
          address: cinema.address,
          badge: cinema.badge,
          rooms: [],
        };
        cinemas.set(cinema.id, cinemaGroup);
      }

      let roomGroup = rooms.get(row.room.id);
      if (!roomGroup) {
        roomGroup = {
          id: row.room.id,
          name: row.room.name,
          nameVi: row.room.nameVi,
          totalSeats: row.room._count.seats,
          showtimes: [],
        };
        rooms.set(row.room.id, roomGroup);
        cinemaGroup.rooms.push(roomGroup);
      }

      const seatCount = countById.get(row.id);
      const slot: AdminScheduleSlot = {
        id: row.id,
        startTime: formatTime(row.startTime),
        endTime: formatTime(row.endTime),
        format: row.format.name,
        movie: {
          id: row.movie.id,
          title: row.movie.title,
          slug: row.movie.slug,
          posterUrl: row.movie.posterUrl,
          duration: row.movie.duration,
          ageRating: row.movie.ageRating?.name ?? null,
        },
        bookedSeats: seatCount?.booked ?? 0,
        heldSeats: seatCount?.held ?? 0,
        totalSeats: row.room._count.seats,
        // "Past" means the feature has ENDED — a showtime still playing keeps
        // its normal styling so evening ops do not read as finished.
        isPast: getShowtimeEnd(row).getTime() <= now.getTime(),
      };
      roomGroup.showtimes.push(slot);
    }

    // Rows arrive ordered by roomId (UUID) — present cinemas/rooms by name.
    for (const cinema of cinemas.values()) {
      cinema.rooms.sort((a, b) => a.name.localeCompare(b.name));
    }
    return {
      date,
      cinemas: Array.from(cinemas.values()).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    };
  }

  /** Per-day showtime counts for the date strip. */
  async getAdminScheduleSummary(from: string, to: string) {
    const rows = await this.showtimesRepository.getShowtimeCountsByDate(
      new Date(`${from}T00:00:00.000Z`),
      new Date(`${to}T00:00:00.000Z`),
    );
    return rows.map((row) => ({
      date: row.date.toISOString().slice(0, 10),
      count: row._count._all,
    }));
  }

  getSlotTemplates() {
    return PROGRAM_SLOT_TEMPLATES;
  }

  /** Per-seat live status for one showtime (admin ops view). */
  async getAdminShowtimeSeats(
    showtimeId: string,
  ): Promise<AdminShowtimeSeatsResult> {
    const data =
      await this.showtimesRepository.getAdminShowtimeSeats(showtimeId);
    if (!data) {
      throw new NotFoundException(`Showtime with id ${showtimeId} not found`);
    }

    // Soft checkout holds live in Redis, not in booking rows — merge them so
    // an in-progress checkout reads as `held` instead of `free`.
    const holdOwners = await this.seatHolds
      .getSeatHoldOwners(showtimeId)
      .catch(() => new Map<string, string>());

    // Row order follows the room's seat-config layout, seats by seat number.
    const rowOrder = new Map<string, number>();
    data.configs.forEach((config, index) => {
      if (!rowOrder.has(config.rowLabel)) rowOrder.set(config.rowLabel, index);
    });
    const sortedSeats = [...data.seats].sort(
      (a, b) =>
        (rowOrder.get(a.rowLabel) ?? 999) - (rowOrder.get(b.rowLabel) ?? 999) ||
        a.seatNumber - b.seatNumber,
    );

    const rows = new Map<string, AdminShowtimeSeatsResult['rows'][number]>();
    for (const seat of sortedSeats) {
      let row = rows.get(seat.rowLabel);
      if (!row) {
        row = { label: seat.rowLabel, seats: [] };
        rows.set(seat.rowLabel, row);
      }
      row.seats.push({
        id: seat.id,
        seatNumber: seat.seatNumber,
        label: `${seat.rowLabel}${seat.seatNumber}`,
        kind: seat.seatType.name.toLowerCase(),
        price: Number(seat.seatType.basePrice),
        status:
          data.statusBySeat.get(seat.id) ??
          (holdOwners.has(seat.id) ? 'held' : 'free'),
      });
    }

    return {
      showtimeId: data.showtime.id,
      roomName: data.showtime.room.name,
      roomNameVi: data.showtime.room.nameVi,
      rows: Array.from(rows.values()),
    };
  }

  /**
   * Auto-program the rolling schedule. Candidates come from the pure
   * programming util; this method only filters (past / existing cell /
   * overlap), optionally inserts, and reports what happened.
   */
  async seedShowtimes(
    dto: SeedShowtimesDto,
  ): Promise<AdminSeedShowtimesResult> {
    const templateKey = dto.template ?? 'standard';
    const template = getSlotTemplate(templateKey);
    if (!template) {
      throw new BadRequestException(`Unknown slot template "${templateKey}"`);
    }
    const horizonDays = dto.horizonDays ?? 7;
    const runDays = dto.runDays ?? 3;
    const dryRun = dto.dryRun ?? false;

    const [movieRows, roomRows, formatRows] = await Promise.all([
      this.showtimesRepository.getSchedulableMovies(),
      this.showtimesRepository.getRoomsForProgramming(),
      this.showtimesRepository.getActiveFormats(),
    ]);

    const movies: ProgramMovie[] = movieRows.map((movie) =>
      classifyProgramMovie({
        id: movie.id,
        slug: movie.slug,
        duration: movie.duration ?? 0,
        ageRating: movie.ageRating?.name ?? null,
        rating: movie.rating === null ? null : Number(movie.rating),
        isFeatured: movie.isFeatured,
      }),
    );

    // Format rule: premium formats only in badge cinemas, biggest rooms first.
    const formatIdByName = new Map(formatRows.map((f) => [f.name, f.id]));
    const formatFor = (name: string) =>
      formatIdByName.get(name) ?? formatIdByName.get('2D');
    const roomsByCinema = new Map<string, typeof roomRows>();
    for (const room of roomRows) {
      const list = roomsByCinema.get(room.cinema.id) ?? [];
      list.push(room);
      roomsByCinema.set(room.cinema.id, list);
    }
    const programRooms: (ProgramRoomInput & { seats: number })[] = [];
    for (const rooms of roomsByCinema.values()) {
      const sorted = [...rooms].sort(
        (a, b) =>
          b._count.seats - a._count.seats || a.name.localeCompare(b.name),
      );
      const badge = sorted[0]?.cinema.badge ?? null;
      sorted.forEach((room, index) => {
        const formatName =
          badge === 'IMAX' && index === 0
            ? 'IMAX'
            : badge === 'IMAX' && index === 1
              ? '4DX'
              : badge === 'DOLBY ATMOS' && index === 0
                ? '4DX'
                : '2D';
        programRooms.push({
          id: room.id,
          formatName,
          seats: room._count.seats,
        });
      });
    }

    // Fail fast on an unresolvable format — a dry run must not preview cells a
    // real run would reject at insert time.
    const missingFormat = programRooms.find(
      (room) => !formatFor(room.formatName),
    );
    if (missingFormat) {
      throw new BadRequestException(
        `Format "${missingFormat.formatName}" is not active`,
      );
    }

    const today = todayInZone();
    const days = Array.from({ length: horizonDays }, (_, index) => {
      const day = new Date(today);
      day.setUTCDate(day.getUTCDate() + index);
      return day;
    });

    const candidates = buildProgramCandidates({
      movies,
      rooms: programRooms,
      days,
      templateKey,
      runDays,
    });

    // Existing cells + ±1 day neighbours feed the skip/overlap pre-check.
    const roomIds = programRooms.map((room) => room.id);
    const rangeFrom = new Date(days[0]);
    rangeFrom.setUTCDate(rangeFrom.getUTCDate() - 1);
    const rangeTo = new Date(days[days.length - 1]);
    rangeTo.setUTCDate(rangeTo.getUTCDate() + 1);
    const existing = await this.showtimesRepository.getShowtimesInRange(
      roomIds,
      rangeFrom,
      rangeTo,
    );

    const existingByCell = new Set(
      existing.map(
        (row) =>
          `${row.roomId}|${row.date.toISOString().slice(0, 10)}|${formatTime(row.startTime)}`,
      ),
    );
    const existingByRoom = new Map<string, typeof existing>();
    for (const row of existing) {
      const list = existingByRoom.get(row.roomId) ?? [];
      list.push(row);
      existingByRoom.set(row.roomId, list);
    }

    const now = new Date();
    const planned: typeof candidates = [];
    const skipped = { exists: 0, conflict: 0, past: 0 };
    const skippedSample: AdminSeedShowtimesResult['skippedSample'] = [];
    const skip = (
      reason: 'exists' | 'conflict' | 'past',
      candidate: (typeof candidates)[number],
    ) => {
      skipped[reason] += 1;
      if (skippedSample.length < 10) {
        skippedSample.push({
          date: candidate.date.toISOString().slice(0, 10),
          roomId: candidate.roomId,
          startTime: candidate.startTime,
          reason,
        });
      }
    };

    for (const candidate of candidates) {
      const startClock = parseWallClock(candidate.startTime);
      const endClock = parseWallClock(candidate.endTime);
      const startInstant = combineDateAndTime(candidate.date, startClock);
      if (startInstant.getTime() <= now.getTime()) {
        skip('past', candidate);
        continue;
      }
      const cellKey = `${candidate.roomId}|${candidate.date.toISOString().slice(0, 10)}|${candidate.startTime}`;
      if (existingByCell.has(cellKey)) {
        skip('exists', candidate);
        continue;
      }

      const candidateEnd = getShowtimeEnd({
        date: candidate.date,
        startTime: startClock,
        endTime: endClock,
      });
      const overlaps = (existingByRoom.get(candidate.roomId) ?? []).some(
        (row) =>
          getShowtimeStart(row).getTime() < candidateEnd.getTime() &&
          startInstant.getTime() < getShowtimeEnd(row).getTime(),
      );
      if (overlaps) {
        skip('conflict', candidate);
        continue;
      }
      planned.push(candidate);
    }

    let created = 0;
    if (!dryRun && planned.length > 0) {
      const formatIdFor = (name: string) => {
        const id = formatFor(name);
        if (!id) {
          throw new BadRequestException(`Format "${name}" is not active`);
        }
        return id;
      };
      const result = await this.showtimesRepository.createManyShowtimes(
        planned.map((candidate) => ({
          movieId: candidate.movieId,
          roomId: candidate.roomId,
          formatId: formatIdFor(candidate.formatName),
          date: candidate.date,
          startTime: parseWallClock(candidate.startTime),
          endTime: parseWallClock(candidate.endTime),
        })),
      );
      created = result.count;
      await this.invalidateShowtimeNamespaces();
      this.logger.log(
        `showtimes seeded: template=${templateKey} days=${horizonDays} created=${created} skipped=${JSON.stringify(skipped)}`,
      );
    }

    return {
      template: templateKey,
      horizonDays,
      runDays,
      dryRun,
      planned: planned.length,
      created,
      skipped,
      moviesScheduled: new Set(planned.map((c) => c.movieId)).size,
      roomsUsed: new Set(planned.map((c) => c.roomId)).size,
      skippedSample,
    };
  }

  // ─── helpers ─────────────────────────────────────────────────

  private resolveMovieLoaders(slug: string) {
    return this.showtimesRepository.getMovieDetailBySlug(slug);
  }

  private async requireSchedulableMovie(slug: string) {
    const movie = await this.resolveMovieLoaders(slug);
    if (!movie) {
      throw new NotFoundException(`Movie with slug ${slug} not found`);
    }
    if (!movie.duration) {
      throw new BadRequestException(
        `Movie "${slug}" has no duration — cannot schedule a showtime`,
      );
    }
    return movie;
  }

  private async requireRoom(roomId: string) {
    const room = await this.showtimesRepository.getRoomById(roomId);
    if (!room) {
      throw new NotFoundException(`Room with id ${roomId} not found`);
    }
    return room;
  }

  private async requireActiveFormat(formatId: string) {
    const format = await this.showtimesRepository.getFormatById(formatId);
    if (!format) {
      throw new NotFoundException(`Format with id ${formatId} not found`);
    }
    if (!format.isActive) {
      throw new BadRequestException('Format is not active');
    }
    return format;
  }

  private requireEndTimeClock(
    startTimeClock: Date,
    duration: number | null,
    movieLabel: string,
  ) {
    if (duration === null || duration === undefined) {
      throw new BadRequestException(
        `Movie "${movieLabel}" has no duration — cannot schedule a showtime`,
      );
    }
    const endTimeClock = computeShowtimeEndTime(startTimeClock, duration);
    if (!endTimeClock) {
      throw new BadRequestException(
        'Movie duration is too long for a single-showtime wall clock slot',
      );
    }
    return endTimeClock;
  }

  private assertFutureStart(startInstant: Date): void {
    if (startInstant.getTime() <= Date.now()) {
      throw new BadRequestException('Showtime must start in the future');
    }
  }

  /**
   * Mirror of the DB `showtime_room_no_overlap` arbiter. Candidate instants
   * use the SAME wall-clock converters as every reader
   * (`combineDateAndTime` + `getShowtimeEnd`, one overnight day max); rows on
   * `[day−1, day, day + 1]` are the only possible neighbours. The room's own
   * row (`excludeId`) never conflicts with itself.
   */
  private async assertRoomFree(
    roomId: string,
    date: Date,
    startTimeClock: Date,
    endTimeClock: Date,
    excludeId?: string,
  ): Promise<void> {
    const neighbourDays = [-1, 0, 1].map((offset) => {
      const day = new Date(date);
      day.setUTCDate(day.getUTCDate() + offset);
      return day;
    });

    const rows = await this.showtimesRepository.getRoomShowtimesOnDates(
      roomId,
      neighbourDays,
    );

    const candidateStart = combineDateAndTime(date, startTimeClock);
    const candidateEnd = getShowtimeEnd({
      date,
      startTime: startTimeClock,
      endTime: endTimeClock,
    });

    const overlaps = rows.some(
      (row) =>
        row.id !== excludeId &&
        getShowtimeStart(row).getTime() < candidateEnd.getTime() &&
        candidateStart.getTime() < getShowtimeEnd(row).getTime(),
    );
    if (overlaps) {
      throw new AppException({
        code: ERROR_CODES.SHOWTIME_CONFLICT,
        message: 'The room already has a showtime overlapping that slot',
        status: HttpStatus.CONFLICT,
      });
    }
  }

  private toOverlapError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('showtime_room_no_overlap')) {
      return new AppException({
        code: ERROR_CODES.SHOWTIME_CONFLICT,
        message: 'The room already has a showtime at that time',
        status: HttpStatus.CONFLICT,
      });
    }
    return error;
  }

  private toAdminShowtime(
    row: Awaited<ReturnType<ShowtimesRepository['getShowtimeRowById']>>,
  ) {
    if (!row) throw new Error('showtime row required');
    return AdminShowtimeResponseSchema.parse({
      id: row.id,
      movie: row.movie,
      room: row.room,
      format: row.format,
      date: row.date,
      startTime: formatTime(row.startTime),
      endTime: formatTime(row.endTime),
    });
  }

  private invalidateShowtimeNamespaces(): Promise<void> {
    return this.cacheInvalidation.invalidateNamespaces('showtimes', 'movies');
  }
}
