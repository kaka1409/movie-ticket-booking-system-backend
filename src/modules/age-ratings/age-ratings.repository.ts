import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class AgeRatingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  getActiveAgeRatings() {
    return this.prisma.ageRating.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
  }

  getAgeRatings() {
    return this.prisma.ageRating.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { movies: true } } },
    });
  }

  getById(id: string) {
    return this.prisma.ageRating.findUnique({ where: { id } });
  }

  getMovieCount(ageRatingId: string) {
    return this.prisma.movie.count({ where: { ageRatingId } });
  }

  createAgeRating(data: Prisma.AgeRatingCreateInput) {
    return this.prisma.ageRating.create({ data });
  }

  updateAgeRatingById(id: string, data: Prisma.AgeRatingUpdateInput) {
    return this.prisma.ageRating.update({ where: { id }, data });
  }

  /** FK `movie.age_rating_id` is Restrict — the count decides delete vs 409. */
  deleteAgeRatingById(id: string) {
    return this.prisma.ageRating.delete({ where: { id } });
  }
}
