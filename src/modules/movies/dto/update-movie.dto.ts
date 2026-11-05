import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { MovieStatus } from 'src/generated/prisma/client';
import { IsSupportedTrailerUrl } from 'src/common/decorators/is-supported-trailer-url';

/**
 * Partial update for a movie. `status` only moves forward
 * (`coming_soon -> now_showing -> ended`, validated in the service), `slug` is
 * immutable, and cast entries are managed by their own endpoints.
 */
export class UpdateMovieDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(MovieStatus)
  status?: MovieStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  synopsis?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  synopsisVi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  director?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  language?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 600 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  duration?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  releaseDate?: string;

  @ApiPropertyOptional({ description: 'Set null/absent to unlink' })
  @IsOptional()
  @IsUUID()
  ageRatingId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  posterUrl?: string | null;

  @ApiPropertyOptional({ description: 'Set null to remove the trailer' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsSupportedTrailerUrl()
  trailerUrl?: string | null;

  @ApiPropertyOptional({ description: 'Replaces the genre list when sent' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  genreIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  featuredLabel?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  featuredLabelVi?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  featuredDescription?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  featuredDescriptionVi?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  featuredFrom?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  featuredTo?: string | null;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  featuredOrder?: number;
}
