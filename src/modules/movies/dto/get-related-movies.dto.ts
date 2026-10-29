import { Type } from 'class-transformer';
import { IsOptional, IsEnum, IsInt, Min, Max } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

export class GetRelatedMoviesDto {
  @ApiPropertyOptional({
    description: 'Response language for localizable content (default en)',
    enum: SUPPORTED_LOCALES,
    example: 'en',
  })
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;

  @ApiPropertyOptional({
    description: 'Number of related movies to return',
    default: 6,
    minimum: 1,
    maximum: 12,
    example: 6,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  limit?: number = 6;
}
