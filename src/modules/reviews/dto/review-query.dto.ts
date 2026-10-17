import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

export const REVIEW_SORT_OPTIONS = ['recent', 'highest', 'lowest'] as const;
export type ReviewSort = (typeof REVIEW_SORT_OPTIONS)[number];

/**
 * Shared query surface for the review list endpoints (`?lang`/`skip`/`limit`/
 * `sort`). Extended by `GetReviewsDto` (adds `movieSlug`) and `GetMyReviewsDto`.
 */
export class ReviewQueryDto {
  // Accepted for catalog-wide ?lang= uniformity (whitelist drops unknown
  // props otherwise); the review payload itself carries no localized content.
  @ApiPropertyOptional({
    description: 'Response language for localizable content (default en)',
    enum: SUPPORTED_LOCALES,
    example: 'en',
  })
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;

  @ApiPropertyOptional({
    example: 0,
    description: 'Number of items to skip for pagination',
    default: 0,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip = 0;

  @ApiPropertyOptional({
    example: 10,
    description: 'Number of items per page',
    default: 10,
    minimum: 1,
    maximum: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 10;

  @ApiPropertyOptional({
    example: 'recent',
    description: 'Sorting criteria for reviews',
    enum: REVIEW_SORT_OPTIONS,
    default: 'recent',
  })
  @IsOptional()
  @IsIn(REVIEW_SORT_OPTIONS)
  sort: ReviewSort = 'recent';
}
