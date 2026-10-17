import { Type, Transform } from 'class-transformer';
import {
  IsOptional,
  IsEnum,
  IsString,
  IsInt,
  IsBoolean,
  IsDateString,
  Min,
  Max,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { MovieStatus } from 'src/generated/prisma/client';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

export class GetMoviesDto {
  @ApiPropertyOptional({
    description: 'Response language for localizable content (default en)',
    enum: SUPPORTED_LOCALES,
    example: 'en',
  })
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;

  @ApiPropertyOptional({
    description: 'Filter only featured movies',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  featured?: boolean;

  @ApiPropertyOptional({
    description: 'Movie status',
    enum: MovieStatus,
    example: MovieStatus.now_showing,
  })
  @IsOptional()
  @IsEnum(MovieStatus)
  status?: MovieStatus;

  @ApiPropertyOptional({
    description:
      'Genres (comma-separated when specifying multiple genres). Accepts canonical or Vietnamese names — e.g. `Action` or `Hành Động` with `?lang=vn`.',
    example: 'Action,Sci-Fi',
  })
  @IsOptional()
  @IsString()
  genres?: string;

  @ApiPropertyOptional({
    description:
      'Search across title, director, synopsis and genre (both locales, case-insensitive)',
    example: 'Interstellar',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Minimum rating filter',
    example: '8.0',
  })
  @IsOptional()
  @IsString()
  rating?: string;

  @ApiPropertyOptional({
    description: 'Age rating filter (e.g. PG-13, R,...)',
    example: 'PG-13',
  })
  @IsOptional()
  @IsString()
  ageRating?: string;

  @ApiPropertyOptional({
    description: 'Minimum duration in minutes (inclusive)',
    example: 90,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationMin?: number;

  @ApiPropertyOptional({
    description: 'Maximum duration in minutes (inclusive)',
    example: 120,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationMax?: number;

  @ApiPropertyOptional({
    description:
      'Showtime format the movie must have a showtime for (e.g. 2D, IMAX, 4DX)',
    example: 'IMAX',
  })
  @IsOptional()
  @IsString()
  format?: string;

  @ApiPropertyOptional({
    description: 'Release date lower bound (YYYY-MM-DD, inclusive)',
    example: '2026-09-01',
  })
  @IsOptional()
  @IsDateString()
  releaseFrom?: string;

  @ApiPropertyOptional({
    description: 'Release date upper bound (YYYY-MM-DD, inclusive)',
    example: '2026-09-30',
  })
  @IsOptional()
  @IsDateString()
  releaseTo?: string;

  @ApiPropertyOptional({
    description: 'Page number',
    default: 1,
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of movies per page',
    default: 12,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 12;
}
