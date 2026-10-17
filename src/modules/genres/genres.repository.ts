import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class GenresRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActiveGenres() {
    return this.prisma.genre.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
  }
}
