import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class ShowtimesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findMovieIdBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: { id: true },
    });
  }

  findByMovieAndDate(movieId: string, date: string) {
    return this.prisma.showtime.findMany({
      where: {
        movieId,
        date: new Date(`${date}T00:00:00.000Z`),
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
}
