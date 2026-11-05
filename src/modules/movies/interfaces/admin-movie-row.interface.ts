import type { MovieStatus } from 'src/generated/prisma/client';

/**
 * Admin list/detail row straight from `MoviesRepository.MOVIE_ADMIN_FIELDS` —
 * `ageRating` and `genres` stay nested; `mapAdminMovie` flattens them into the
 * wire shape `AdminMovieResponseSchema` parses.
 */
export interface AdminMovieRow {
  id: string;
  title: string;
  slug: string;
  status: MovieStatus;
  posterUrl: string | null;
  trailerUrl: string | null;
  synopsis: string | null;
  synopsisVi: string | null;
  director: string | null;
  language: string | null;
  duration: number | null;
  releaseDate: Date | null;
  rating: unknown;
  isFeatured: boolean;
  featuredLabel: string | null;
  featuredLabelVi: string | null;
  featuredDescription: string | null;
  featuredDescriptionVi: string | null;
  featuredFrom: Date | null;
  featuredTo: Date | null;
  featuredOrder: number | null;
  ageRating: { id: string; name: string } | null;
  genres: {
    genre: { id: string; name: string; nameVi: string | null };
  }[];
  _count?: { showtimes: number; reviews: number; wishlists: number };
}
