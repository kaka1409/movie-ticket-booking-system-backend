import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

export class GetFoodItemsDto {
  @ApiPropertyOptional({
    description: 'Response language for localizable content (default en)',
    enum: SUPPORTED_LOCALES,
    example: 'en',
  })
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;

  @ApiPropertyOptional({
    example: 'popcorn',
    description: 'Food category filter',
  })
  @IsOptional()
  @IsString()
  category?: string;
}
