import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class AgeRatingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active age ratings for filter options — sorted by sortOrder, then name. */
  getAllAgeRatings() {
    return this.prisma.ageRating.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    });
  }
}
