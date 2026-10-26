import {
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { WishlistRepository } from './wishlist.repository';
import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { makeWishlistItemSchema } from './schemas/wishlist.response.schema';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

@Injectable()
export class WishlistService {
  private readonly logger = new Logger(WishlistService.name);

  constructor(private readonly wishlistRepository: WishlistRepository) {}

  async getWishlist(userId: string, lang: SupportedLocale = 'en') {
    const locale = resolveLocale(lang);
    const entries = await this.wishlistRepository.getWishlistByUserId(userId);
    return entries.map((entry) => makeWishlistItemSchema(locale).parse(entry));
  }

  async addToWishlist(
    userId: string,
    movieId: string,
    lang: SupportedLocale = 'en',
  ) {
    const locale = resolveLocale(lang);
    const movie = await this.wishlistRepository.getMovieById(movieId);
    if (!movie) {
      throw new NotFoundException(`Movie with id ${movieId} not found`);
    }

    let entry: Awaited<ReturnType<WishlistRepository['createWishlistEntry']>>;
    try {
      entry = await this.wishlistRepository.createWishlistEntry(
        userId,
        movieId,
      );
    } catch (error) {
      if (this.isDuplicateEntryError(error)) {
        throw new AppException({
          code: ERROR_CODES.ALREADY_WISHLISTED,
          message: 'Movie is already in your wishlist',
          status: HttpStatus.CONFLICT,
        });
      }
      throw error;
    }

    this.logger.debug(`wishlist add: user=${userId} movie=${movieId}`);
    return makeWishlistItemSchema(locale).parse(entry);
  }

  async removeFromWishlist(userId: string, movieId: string) {
    const entry = await this.wishlistRepository.getWishlistEntry(
      userId,
      movieId,
    );
    if (!entry) {
      throw new NotFoundException('Movie is not in your wishlist');
    }
    await this.wishlistRepository.deleteWishlistEntry(userId, movieId);
    this.logger.debug(`wishlist remove: user=${userId} movie=${movieId}`);
    return { movieId, deleted: true };
  }

  private isDuplicateEntryError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
}
