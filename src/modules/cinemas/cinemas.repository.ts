import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class CinemasRepository {
  constructor(private readonly prisma: PrismaService) {}

  getAllCinemasWithRooms() {
    return this.prisma.cinema.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        address: true,
        badge: true,
        rooms: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  getCinemaById(id: string) {
    return this.prisma.cinema.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        address: true,
        badge: true,
        rooms: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }
}
