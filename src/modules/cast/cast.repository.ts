import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';
import { GetCastMembersDto } from './dto/get-cast-members.dto';

const CAST_MEMBER_FIELDS = {
  id: true,
  name: true,
  imageUrl: true,
  _count: { select: { movies: true } },
} as const satisfies Prisma.CastMemberSelect;

@Injectable()
export class CastRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ─── CastMember catalog ───────────────────────────────────────

  async getCastMembers(params: GetCastMembersDto) {
    const page = Number(params.page) || 1;
    const limit = Number(params.limit) || 20;

    const where: Prisma.CastMemberWhereInput = params.search
      ? { name: { contains: params.search, mode: 'insensitive' } }
      : {};

    return this.prisma.castMember.findMany({
      where,
      select: CAST_MEMBER_FIELDS,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  countCastMembers(params: GetCastMembersDto) {
    const where: Prisma.CastMemberWhereInput = params.search
      ? { name: { contains: params.search, mode: 'insensitive' } }
      : {};

    return this.prisma.castMember.count({ where });
  }

  getCastMemberById(id: string) {
    return this.prisma.castMember.findUnique({
      where: { id },
      select: CAST_MEMBER_FIELDS,
    });
  }

  getCastMemberByName(name: string) {
    return this.prisma.castMember.findFirst({ where: { name } });
  }

  createCastMember(data: { name: string; imageUrl?: string }) {
    return this.prisma.castMember.create({
      data,
      select: CAST_MEMBER_FIELDS,
    });
  }

  updateCastMemberById(id: string, data: Prisma.CastMemberUpdateInput) {
    return this.prisma.castMember.update({
      where: { id },
      data,
      select: CAST_MEMBER_FIELDS,
    });
  }

  deleteCastMemberById(id: string) {
    return this.prisma.castMember.delete({ where: { id } });
  }

  // ─── MovieCast links ──────────────────────────────────────────

  /** Cast list for a movie (independent of the public detail mapper). */
  getMovieCastBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: {
        id: true,
        castMembers: {
          orderBy: [{ sortOrder: 'asc' }, { castMember: { name: 'asc' } }],
          select: {
            castId: true,
            roleName: true,
            sortOrder: true,
            castMember: { select: { name: true, imageUrl: true } },
          },
        },
      },
    });
  }

  /** Movie existence check for link routes — CastModule cannot import
   * MoviesModule (MoviesModule imports this one), so the lookup lives here. */
  getMovieIdBySlug(slug: string) {
    return this.prisma.movie.findUnique({
      where: { slug },
      select: { id: true },
    });
  }

  getMovieCastLink(movieId: string, castId: string) {
    return this.prisma.movieCast.findUnique({
      where: {
        movieId_castId: { movieId, castId },
      },
      select: {
        movieId: true,
        castId: true,
        roleName: true,
        sortOrder: true,
        castMember: { select: { name: true, imageUrl: true } },
      },
    });
  }

  addMovieCastRow(
    movieId: string,
    castId: string,
    roleName: string | null,
    sortOrder = 0,
  ) {
    return this.prisma.movieCast.create({
      data: {
        movieId,
        castId,
        roleName,
        sortOrder,
      },
      select: {
        castId: true,
        roleName: true,
        sortOrder: true,
        castMember: { select: { name: true, imageUrl: true } },
      },
    });
  }

  updateMovieCastRow(
    movieId: string,
    castId: string,
    data: Prisma.MovieCastUpdateInput,
  ) {
    return this.prisma.movieCast.update({
      where: { movieId_castId: { movieId, castId } },
      data,
      select: {
        castId: true,
        roleName: true,
        sortOrder: true,
        castMember: { select: { name: true, imageUrl: true } },
      },
    });
  }

  deleteMovieCastRow(movieId: string, castId: string) {
    return this.prisma.movieCast.deleteMany({
      where: { movieId, castId },
    });
  }
}
