import { Injectable } from '@nestjs/common';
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
        ageRating: true,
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
        format: true,
        room: {
          select: {
            id: true,
            name: true,
            cinema: {
              select: {
                id: true,
                name: true,
                address: true,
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
        format: true,
        movie: {
          select: {
            id: true,
            title: true,
            slug: true,
            posterUrl: true,
            duration: true,
            ageRating: true,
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
                badge: true,
              },
            },
          },
        },
      },
    });
  }
}
