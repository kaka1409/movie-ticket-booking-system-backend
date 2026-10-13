import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

export class GetShowtimeDatesDto {
  @ApiProperty({
    example: 'avatar-the-way-of-water',
    description: 'Unique slug of the movie',
  })
  @IsString()
  @IsNotEmpty()
  movieSlug: string;

  @ApiPropertyOptional({
    description: 'Response language for localizable content (default en)',
    enum: SUPPORTED_LOCALES,
    example: 'en',
  })
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;
}
