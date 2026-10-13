import { Injectable } from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
import { MoviesRepository } from './movies.repository';
import { NotFoundException } from '@nestjs/common';
import { pickLocaleText, resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Input accepted by `mapMovie` — structural view over Prisma movie rows
 * (list select or full include). Fields the mapper defends with `??`/guards
 * are optional so both repository shapes are assignable.
 */
export interface MovieViewInput {
  id: string;
  title: string;
  slug?: string;
  rating?: unknown;
  duration?: number | null;
  posterUrl?: string | null;
  synopsis?: string | null;
  synopsisVi?: string | null;
  director?: string | null;
  language?: string | null;
  ageRating?: string | null;
  featuredLabel?: string | null;
  featuredLabelVi?: string | null;
  featuredDescription?: string | null;
  featuredDescriptionVi?: string | null;
  releaseDate?: Date | string | null;
  genres?:
    | {
        genre?: { name?: string | null; nameVi?: string | null } | null;
        name?: string | null;
      }[]
    | null;
  castMembers?:
    | {
        castMember?: { name?: string | null; imageUrl?: string | null } | null;
        roleName?: string | null;
      }[]
    | null;
}

@Injectable()
export class MoviesService {
  constructor(private readonly moviesRepository: MoviesRepository) {}

  async getMoviesByFilter(query: GetMoviesDto) {
    const lang = resolveLocale(query.lang);
    if (query.featured) {
      const movies = await this.moviesRepository.getMoviesByFilter(query);
      return {
        movies: movies.map((movie: MovieViewInput) =>
          this.mapMovie(movie, lang),
        ),
        pagination: {}, // featured movies don't need pagination
      };
    }

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 12;

    const [movies, total] = await Promise.all([
      this.moviesRepository.getMoviesByFilter(query),
      this.moviesRepository.countMoviesByFilter(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      movies: movies.map((movie: MovieViewInput) => this.mapMovie(movie, lang)),
      pagination: {
        total,
        totalPages,
        page: page,
        limit: limit,
        hasNextPage: page < totalPages,
      },
    };
  }

  async getMovieBySlug(slug: string, lang: SupportedLocale = 'en') {
    const movie = await this.moviesRepository.getMovieBySlug(slug);

    if (!movie)
      throw new NotFoundException(`Movie with slug ${slug} not found`);

    return this.mapMovie(movie, resolveLocale(lang));
  }

  private mapMovie(movie: MovieViewInput, lang: SupportedLocale) {
    const genresList = movie.genres
      ? movie.genres.map(
          (item) =>
            pickLocaleText(item.genre?.name, item.genre?.nameVi, lang) ||
            item.name,
        )
      : [];

    return {
      id: movie.id,
      title: movie.title,
      slug: movie.slug,
      genre: genresList.join(', '),
      genres: genresList,
      rating: Number(movie.rating),
      duration: movie.duration ?? 0,
      src: movie.posterUrl ?? undefined,
      posterUrl: movie.posterUrl ?? undefined,
      synopsis: pickLocaleText(movie.synopsis, movie.synopsisVi, lang, ''),
      director: movie.director ?? '',
      language: movie.language ?? '',
      ageRating: movie.ageRating ?? '',
      featuredLabel: pickLocaleText(
        movie.featuredLabel,
        movie.featuredLabelVi,
        lang,
        '',
      ),
      featuredDescription: pickLocaleText(
        movie.featuredDescription,
        movie.featuredDescriptionVi,
        lang,
        '',
      ),
      releaseDate: movie.releaseDate
        ? typeof movie.releaseDate === 'string'
          ? movie.releaseDate
          : movie.releaseDate.toISOString().slice(0, 10)
        : '',
      cast: movie.castMembers
        ? movie.castMembers.map((item) => ({
            name: item.castMember?.name ?? '',
            role: item.roleName ?? '',
            src: item.castMember?.imageUrl ?? '',
          }))
        : [],
    };
  }
}
