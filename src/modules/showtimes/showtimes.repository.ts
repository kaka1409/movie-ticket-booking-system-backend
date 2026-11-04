import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ShowtimesRepository {
  constructor(private readonly prisma: PrismaService) {}

  getMovieDetailBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        posterUrl: true,
        duration: true,
        ageRating: { select: { name: true } },
      },
    });
  }

  getShowtimesByMovieAndDate(movieId: string, date: string, cinemaId?: string) {
    return this.prisma.showtime.findMany({
      where: {
        movieId,
        date: new Date(`${date}T00:00:00.000Z`),
        ...(cinemaId ? { room: { cinemaId } } : {}),
      },
      orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        format: { select: { name: true } },
        room: {
          select: {
            id: true,
            name: true,
            cinema: {
              select: {
                id: true,
                name: true,
                address: true,
                latitude: true,
                longitude: true,
                badge: true,
              },
            },
          },
        },
      },
    });
  }

  getShowtimeDatesByMovie(movieId: string, fromDate?: Date) {
    return this.prisma.showtime.findMany({
      where: {
        movieId,
        ...(fromDate ? { date: { gte: fromDate } } : {}),
      },
      select: {
        date: true,
      },
      distinct: ['date'],
      orderBy: {
        date: 'asc',
      },
    });
  }

  getShowtimeById(id: string) {
    return this.prisma.showtime.findUnique({
      where: { id },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        format: { select: { name: true } },
        movie: {
          select: {
            id: true,
            title: true,
            slug: true,
            posterUrl: true,
            duration: true,
            ageRating: { select: { name: true } },
          },
        },
        room: {
          select: {
            id: true,
            name: true,
            cinema: {
              select: {
                id: true,
                name: true,
                address: true,
                latitude: true,
                longitude: true,
                badge: true,
              },
            },
          },
        },
      },
    });
  }

  // ─── Admin write paths ────────────────────────────────────────

  getRoomById(roomId: string) {
    return this.prisma.room.findUnique({ where: { id: roomId } });
  }

  getFormatById(formatId: string) {
    return this.prisma.format.findUnique({ where: { id: formatId } });
  }

  /**
   * Showtimes of one room on the given wall-clock days. Overlap in TS
   * (`getShowtimeStart`/`getShowtimeEnd` on these rows) mirrors the DB
   * `tsrange` EXCLUDE — callers pass `[day − 1, day, day + 1]` so overnight
   * neighbours are seen.
   */
  getRoomShowtimesOnDates(roomId: string, dates: Date[]) {
    return this.prisma.showtime.findMany({
      where: {
        roomId,
        date: { in: dates },
      },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
      },
    });
  }

  createShowtime(data: Prisma.ShowtimeCreateInput) {
    return this.prisma.showtime.create({
      data,
      include: {
        movie: {
          select: { id: true, slug: true, title: true, duration: true },
        },
        room: {
          select: {
            id: true,
            name: true,
            cinema: { select: { id: true, name: true } },
          },
        },
        format: { select: { id: true, name: true } },
      },
    });
  }

  getShowtimeRowById(id: string) {
    return this.prisma.showtime.findUnique({
      where: { id },
      include: {
        movie: {
          select: { id: true, slug: true, title: true, duration: true },
        },
        room: {
          select: {
            id: true,
            name: true,
            cinema: { select: { id: true, name: true } },
          },
        },
        format: { select: { id: true, name: true } },
      },
    });
  }

  countEditedBookingsByShowtime(showtimeId: string) {
    return this.prisma.booking.count({
      where: {
        showtimeId,
        status: { in: ['pending', 'paid'] },
      },
    });
  }

  countAllBookingsByShowtime(showtimeId: string) {
    return this.prisma.booking.count({ where: { showtimeId } });
  }

  updateShowtimeById(id: string, data: Prisma.ShowtimeUpdateInput) {
    return this.prisma.showtime.update({
      where: { id },
      data,
      include: {
        movie: {
          select: { id: true, slug: true, title: true, duration: true },
        },
        room: {
          select: {
            id: true,
            name: true,
            cinema: { select: { id: true, name: true } },
          },
        },
        format: { select: { id: true, name: true } },
      },
    });
  }

  deleteShowtimeById(id: string) {
    return this.prisma.showtime.delete({ where: { id } });
  }
}
