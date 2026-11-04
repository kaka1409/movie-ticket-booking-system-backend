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
import type { GroupedShowtimeCinema } from './interfaces/grouped-showtime-cinema.interface';
import { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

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
