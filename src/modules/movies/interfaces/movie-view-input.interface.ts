/**
 * mapMovie input: structural view over list/detail row shapes (optional
 * ??-guarded fields).
 */
export interface MovieViewInput {
  id: string;
  title: string;
  slug?: string;
  /** Decimal | null — `null` means the movie has no live review yet. */
  rating?: unknown;
  duration?: number | null;
  posterUrl?: string | null;
  trailerUrl?: string | null;
  synopsis?: string | null;
  synopsisVi?: string | null;
  director?: string | null;
  language?: string | null;
  ageRating?: { name?: string | null } | null;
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
