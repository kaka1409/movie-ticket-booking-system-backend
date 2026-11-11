import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';
import {
  REVIEW_SORT_OPTIONS,
  type ReviewSort,
} from '../types/review-sort.type';
import {
  ADMIN_REVIEW_SORT_FIELDS,
  type AdminReviewSortField,
} from '../types/admin-review-sort.type';
import { SORT_ORDERS, type SortOrder } from 'src/common/types/sort-order.type';

export const ADMIN_REVIEW_STATUSES = ['all', 'live', 'deleted'] as const;
export type AdminReviewStatus = (typeof ADMIN_REVIEW_STATUSES)[number];

/**
 * Admin review table query (`GET /reviews/admin`). `search` is matched
 * server-side against the author's name/email, the movie title and the comment.
 */
export class AdminGetReviewsDto {
  @ApiPropertyOptional({
    description: 'Response language for localizable content (default en)',
    enum: SUPPORTED_LOCALES,
    example: 'en',
  })
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Matches author, movie title or comment',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Exact movie slug' })
  @IsOptional()
  @IsString()
  movieSlug?: string;

  @ApiPropertyOptional({ description: 'Exact review author id' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  rating?: number;

  @ApiPropertyOptional({ enum: ADMIN_REVIEW_STATUSES, default: 'all' })
  @IsOptional()
  @IsIn(ADMIN_REVIEW_STATUSES)
  status?: AdminReviewStatus;

  @ApiPropertyOptional({
    description: 'Sorting criteria for reviews',
    enum: REVIEW_SORT_OPTIONS,
    default: 'recent',
  })
  @IsOptional()
  @IsIn(REVIEW_SORT_OPTIONS)
  sort?: ReviewSort;

  @ApiPropertyOptional({
    description:
      'Header-column sort; when present it overrides the preset `sort` ranking',
    enum: ADMIN_REVIEW_SORT_FIELDS,
  })
  @IsOptional()
  @IsIn(ADMIN_REVIEW_SORT_FIELDS)
  sortBy?: AdminReviewSortField;

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @IsIn(SORT_ORDERS)
  dir?: SortOrder;
}
