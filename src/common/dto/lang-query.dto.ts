import { IsEnum, IsOptional } from 'class-validator';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * `?lang=en|vn` for localized catalog endpoints. Absent → default (`en`);
 * unknown codes → 400 via the global `ValidationPipe` (same as every other
 * query enum). Endpoints without any other query params take this DTO as
 * their whole `@Query()`.
 */
export class LangQueryDto {
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;
}
