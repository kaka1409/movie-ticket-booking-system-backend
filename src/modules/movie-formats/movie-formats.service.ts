import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class MovieFormatsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active formats for filter options — sorted by sortOrder, then name. */
  getAllMovieFormats() {
    return this.prisma.format.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    });
  }
}
