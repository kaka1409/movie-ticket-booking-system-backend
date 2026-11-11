import { IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { GetMoviesDto } from './get-movies.dto';
import {
  FEATURED_STATES,
  type FeaturedState,
} from '../types/featured-state.type';
import {
  ADMIN_MOVIE_SORT_FIELDS,
  type AdminMovieSortField,
} from '../types/admin-movie-sort.type';
import { SORT_ORDERS, type SortOrder } from 'src/common/types/sort-order.type';

/**
 * Admin movie table query — extends the public filters with `featuredState`,
 * whose window semantics differ on purpose: `active` mirrors what the public
 * `?featured=true` read returns, while `flagged`/`scheduled`/`expired` expose
 * the raw `isFeatured` flag states the storefront never sees.
 */
export class AdminGetMoviesDto extends GetMoviesDto {
  @ApiPropertyOptional({
    description:
      'Featured lifecycle state: flagged (isFeatured), active (inside the featured window, what the home block shows), scheduled (featuredFrom in the future), expired (featuredTo in the past)',
    enum: FEATURED_STATES,
    example: 'active',
  })
  @IsOptional()
  @IsIn(FEATURED_STATES)
  featuredState?: FeaturedState;

  @ApiPropertyOptional({
    description: 'Table column to sort by (default: createdAt desc)',
    enum: ADMIN_MOVIE_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(ADMIN_MOVIE_SORT_FIELDS)
  sort?: AdminMovieSortField;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  dir?: SortOrder;
}
