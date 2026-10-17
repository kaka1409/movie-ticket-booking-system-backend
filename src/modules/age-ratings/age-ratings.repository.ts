import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class AgeRatingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActiveAgeRatings() {
    return this.prisma.ageRating.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
  }
}
