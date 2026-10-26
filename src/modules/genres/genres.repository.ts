import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

@Injectable()
export class GenresRepository {
  constructor(private readonly prisma: PrismaService) {}

  getActiveGenres() {
    return this.prisma.genre.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, nameVi: true },
    });
  }

  getGenres() {
    return this.prisma.genre.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { movies: true } } },
    });
  }

  getById(id: string) {
    return this.prisma.genre.findUnique({ where: { id } });
  }

  getMovieGenreCount(genreId: string) {
    return this.prisma.movieGenre.count({ where: { genreId } });
  }

  createGenre(data: Prisma.GenreCreateInput) {
    return this.prisma.genre.create({ data });
  }

  updateGenreById(id: string, data: Prisma.GenreUpdateInput) {
    return this.prisma.genre.update({ where: { id }, data });
  }

  /** FK `movie_genre.genre_id` is Restrict — the count decides delete vs 409. */
  deleteGenreById(id: string) {
    return this.prisma.genre.delete({ where: { id } });
  }
}
