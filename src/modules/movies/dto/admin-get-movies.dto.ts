import { IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { GetMoviesDto } from './get-movies.dto';
import {
  FEATURED_STATES,
  type FeaturedState,
} from '../types/featured-state.type';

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
}
