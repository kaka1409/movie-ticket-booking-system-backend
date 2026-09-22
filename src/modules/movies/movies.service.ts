import { Injectable } from "@nestjs/common";
import { GetMoviesDto } from "./dto/get-movies.dto";
import { MoviesRepository } from "./movies.repository";
import { NotFoundException } from "@nestjs/common";

@Injectable()
export class MoviesService {
  constructor(private readonly moviesRepository: MoviesRepository) {}

  async getMovies(query: GetMoviesDto) {

    // Featured movies
    if (query.featured) {
      const movies = await this.moviesRepository.getMovies(query);
      return {
        movies: movies.map(movie => this.mapMovie(movie)),
        pagination: {} // featured movies don't need pagination
      }
    }

    // Movies listing
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 12;
    
    const [movies, total] = await Promise.all([
      this.moviesRepository.getMovies(query),
      this.moviesRepository.countMovies(query),
    ]);

    const totalPages = Math.ceil(total / limit);
    
    return {
      movies: movies.map(movie => this.mapMovie(movie)),
      pagination: {
        total,
        totalPages,
        page: page,
        limit: limit,
        hasNextPage: page < totalPages,  
      }
    }
  }

  async getMoviesBySlug(slug: string) {
    const movie = await this.moviesRepository.getMoviesBySlug(slug);

    if (!movie) throw new NotFoundException(`Movie with slug ${slug} not found`);
    
    return this.mapMovie(movie);
  }

  private mapMovie(movie: any) {
    const genresList = movie.genres
      ? movie.genres.map((item: any) => item.genre?.name || item.name)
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
      synopsis: movie.synopsis ?? "",
      director: movie.director ?? "",
      language: movie.language ?? "",
      ageRating: movie.ageRating ?? "",
      featuredLabel: movie.featuredLabel ?? "",
      featuredDescription: movie.featuredDescription ?? "",
      releaseDate: movie.releaseDate
        ? (typeof movie.releaseDate === 'string'
            ? movie.releaseDate
            : movie.releaseDate.toISOString().slice(0, 10))
        : "",
      cast: movie.castMembers
        ? movie.castMembers.map((item: any) => ({
            name: item.castMember?.name ?? "",
            role: item.roleName ?? "",
            src: item.castMember?.imageUrl ?? "",
          }))
        : [],
    };
  }
}