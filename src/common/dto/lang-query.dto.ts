import { IsEnum, IsOptional } from 'class-validator';
import { SUPPORTED_LOCALES } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** ?lang=en|vn for catalog endpoints. Absent → en; unknown → 400 via ValidationPipe. Query-less endpoints take this as whole @Query(). */
export class LangQueryDto {
  @IsOptional()
  @IsEnum(SUPPORTED_LOCALES)
  lang?: SupportedLocale;
}
