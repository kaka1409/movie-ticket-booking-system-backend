import { Injectable, NotFoundException } from '@nestjs/common';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { GetShowtimeDatesDto } from './dto/get-showtime-dates.dto';
import { ShowtimesRepository } from './showtimes.repository';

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

  async getShowtimes(query: GetShowtimesDto) {
    const movie = await this.showtimesRepository.getMovieBySlug(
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
      const formattedStartTime = this.formatTime(showtime.startTime);
      const formattedEndTime = this.formatTime(showtime.endTime);

      const isAvailable = this.checkAvailability(
        query.date,
        formattedStartTime,
      );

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

      cinemaGroup.showtimes.push({
        id: showtime.id,
        startTime: formattedStartTime,
        endTime: formattedEndTime,
        format: showtime.format,
        roomId: showtime.room.id,
        roomName: showtime.room.name,
        isAvailable,
      });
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

  async getShowtimeDates(query: GetShowtimeDatesDto) {
    const movie = await this.showtimesRepository.getMovieBySlug(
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

    const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return records.map((record) => {
      const d = new Date(record.date);
      const dateStr = d.toISOString().slice(0, 10);
      return {
        date: dateStr,
        dayOfWeek: weekdayNames[d.getUTCDay()],
        day: d.getUTCDate(),
        month: d.getUTCMonth() + 1,
        hasShowtimes: true,
      };
    });
  }

  async getShowtimeById(id: string) {
    const showtime = await this.showtimesRepository.getShowtimeById(id);

    if (!showtime) {
      throw new NotFoundException(`Showtime with id ${id} not found`);
    }

    const formattedStartTime = this.formatTime(showtime.startTime);
    const formattedEndTime = this.formatTime(showtime.endTime);
    const dateStr = showtime.date.toISOString().slice(0, 10);

    return {
      id: showtime.id,
      date: dateStr,
      startTime: formattedStartTime,
      endTime: formattedEndTime,
      format: showtime.format,
      isAvailable: this.checkAvailability(dateStr, formattedStartTime),
      movie: {
        id: showtime.movie.id,
        title: showtime.movie.title,
        slug: showtime.movie.slug,
        posterUrl: showtime.movie.posterUrl ?? undefined,
        duration: showtime.movie.duration ?? 0,
        ageRating: showtime.movie.ageRating ?? '',
      },
      cinema: {
        id: showtime.room.cinema.id,
        name: showtime.room.cinema.name,
        address: showtime.room.cinema.address,
        badge: showtime.room.cinema.badge ?? '',
      },
      room: {
        id: showtime.room.id,
        name: showtime.room.name,
      },
    };
  }

  private formatTime(value: Date | string): string {
    if (typeof value === 'string') return value.slice(0, 5);

    const hours = String(value.getHours()).padStart(2, '0');
    const minutes = String(value.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  private checkAvailability(dateStr: string, timeStr: string): boolean {
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hours, minutes] = timeStr.split(':').map(Number);

    const showtimeDateTime = new Date(year, month - 1, day, hours, minutes);
    const now = new Date();

    return showtimeDateTime > now;
  }
}
