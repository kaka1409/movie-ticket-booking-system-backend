import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/database/prisma/prisma.service';

const WISHLIST_MOVIE_SELECT = {
  id: true,
  slug: true,
  title: true,
  posterUrl: true,
  rating: true,
  duration: true,
  ageRating: { select: { name: true } },
  status: true,
  releaseDate: true,
  genres: {
    select: { genre: { select: { name: true, nameVi: true } } },
  },
} satisfies Prisma.MovieSelect;

@Injectable()
export class WishlistRepository {
  constructor(private readonly prisma: PrismaService) {}

  getWishlistByUserId(userId: string) {
    return this.prisma.wishlist.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { movieId: 'asc' }],
      include: { movie: { select: WISHLIST_MOVIE_SELECT } },
    });
  }

  getMovieById(movieId: string) {
    return this.prisma.movie.findUnique({
      where: { id: movieId },
      select: { id: true },
    });
  }

  getWishlistEntry(userId: string, movieId: string) {
    return this.prisma.wishlist.findUnique({
      where: { userId_movieId: { userId, movieId } },
    });
  }

  createWishlistEntry(userId: string, movieId: string) {
    return this.prisma.wishlist.create({
      data: { userId, movieId },
      include: { movie: { select: WISHLIST_MOVIE_SELECT } },
    });
  }

  deleteWishlistEntry(userId: string, movieId: string) {
    return this.prisma.wishlist.delete({
      where: { userId_movieId: { userId, movieId } },
    });
  }
}
