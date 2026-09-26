import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export const REVIEW_SORT_OPTIONS = ['recent', 'highest', 'lowest'] as const;
export type ReviewSort = (typeof REVIEW_SORT_OPTIONS)[number];

export class GetReviewsDto {
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 10;

  @IsOptional()
  @IsIn(REVIEW_SORT_OPTIONS)
  sort: ReviewSort = 'recent';
}
