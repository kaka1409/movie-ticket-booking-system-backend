import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class MovieFormatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActiveFormats() {
    return this.prisma.format.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
  }
}
