import { Injectable, NotFoundException } from '@nestjs/common';
import { GetShowtimesDto } from './dto/get-showtimes.dto';
import { ShowtimesRepository } from './showtimes.repository';

@Injectable()
export class ShowtimesService {
  constructor(private readonly showtimesRepository: ShowtimesRepository) {}

  async getShowtimes(query: GetShowtimesDto) {
    const movie = await this.showtimesRepository.findMovieIdBySlug(
      query.movieSlug,
    );

    if (!movie) {
      throw new NotFoundException(
        `Movie with slug ${query.movieSlug} not found`,
      );
    }

    const showtimes = await this.showtimesRepository.findByMovieAndDate(
      movie.id,
      query.date,
    );

    return showtimes.map((showtime) => ({
      id: showtime.id,
      date: showtime.date.toISOString().slice(0, 10),
      startTime: this.formatTime(showtime.startTime),
      endTime: this.formatTime(showtime.endTime),
      format: showtime.format,
      roomId: showtime.room.id,
      roomName: showtime.room.name,
      cinema: {
        id: showtime.room.cinema.id,
        name: showtime.room.cinema.name,
        address: showtime.room.cinema.address,
        badge: showtime.room.cinema.badge ?? '',
      },
    }));
  }

  private formatTime(value: Date | string): string {
    if (typeof value === 'string') return value.slice(0, 5);

    const hours = String(value.getHours()).padStart(2, '0');
    const minutes = String(value.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}
