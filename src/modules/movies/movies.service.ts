import { Injectable } from '@nestjs/common';
import { GetMoviesDto } from './dto/get-movies.dto';
import { MoviesRepository } from './movies.repository';
import { NotFoundException } from '@nestjs/common';
import { resolveLocale } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import type { MovieViewInput } from './interfaces/movie-view-input.interface';
import { mapMovie } from './mappers/movies.mapper';

@Injectable()
export class MoviesService {
  constructor(private readonly moviesRepository: MoviesRepository) {}

  async getMoviesByFilter(query: GetMoviesDto) {
    const lang = resolveLocale(query.lang);
    if (query.featured) {
      const movies = await this.moviesRepository.getMoviesByFilter(query);
      return {
        movies: movies.map((movie: MovieViewInput) => mapMovie(movie, lang)),
        pagination: {},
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
      movies: movies.map((movie: MovieViewInput) => mapMovie(movie, lang)),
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

    return mapMovie(movie, resolveLocale(lang));
  }
}
