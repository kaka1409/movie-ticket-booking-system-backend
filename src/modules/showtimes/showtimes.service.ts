import { Injectable, NotFoundException } from '@nestjs/common';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { GetShowtimeDatesDto } from './dto/get-showtime-dates.dto';
import { ShowtimesRepository } from './showtimes.repository';
import {
  ShowtimeDetailResponseSchema,
  ShowtimeSlotResponseSchema,
} from './dto/showtime.response.schema';
import { toShowtimeDateOption } from './showtimes.mapper';
import { resolveLocale } from 'src/common/utils/locale';

export interface GroupedShowtimeCinema {
  id: string;
  name: string;
  address: string;
  badge: string;
  showtimes: {
    id: string;
    startTime: string;
    endTime: string;
    format: string;
    roomId: string;
    roomName: string;
    isAvailable: boolean;
  }[];
}

@Injectable()
export class ShowtimesService {
  constructor(private readonly showtimesRepository: ShowtimesRepository) {}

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

      const isAvailable = this.isShowtimeInFuture(query.date, slot.startTime);

      let cinemaGroup = cinemaMap.get(cinema.id);
      if (!cinemaGroup) {
        cinemaGroup = {
          id: cinema.id,
          name: cinema.name,
          address: cinema.address,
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
        ageRating: movie.ageRating ?? '',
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

    const today = new Date();
    today.setHours(0, 0, 0, 0);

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
    const dateStr = detail.date;

    // Computed, not row data: attached after the schema parse.
    return {
      ...detail,
      isAvailable: this.isShowtimeInFuture(dateStr, detail.startTime),
    };
  }

  private isShowtimeInFuture(dateStr: string, timeStr: string): boolean {
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hours, minutes] = timeStr.split(':').map(Number);

    const showtimeDateTime = new Date(year, month - 1, day, hours, minutes);
    const now = new Date();

    return showtimeDateTime > now;
  }
}
