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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const REVIEW_SORT_OPTIONS = ['recent', 'highest', 'lowest'] as const;
export type ReviewSort = (typeof REVIEW_SORT_OPTIONS)[number];

export class GetReviewsDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Unique slug identifier of the movie',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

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
