import { AppException } from 'src/common/response/error.response';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import { HttpStatus } from '@nestjs/common';

/**
 * Data locales. Codes match the frontend (`Locale = "en" | "vn"` — note `vn`,
 * not ISO `vi`), so the FE `?lang=` value passes through untouched.
 */
export const SUPPORTED_LOCALES = ['en', 'vn'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = 'en';

/** Query-validated `?lang=` → locale; absent → default. */
export function resolveLocale(lang?: SupportedLocale): SupportedLocale {
  return lang ?? DEFAULT_LOCALE;
}

/**
 * Raw `?lang=` (endpoints without a query DTO) → locale; unknown codes are a
 * 400, mirroring `@IsEnum` on the DTO path.
 */
export function resolveLocaleOrThrow(raw: string | undefined): SupportedLocale {
  if (raw === undefined) return DEFAULT_LOCALE;
  if (raw === 'en' || raw === 'vn') return raw;
  throw new AppException({
    code: ERROR_CODES.VALIDATION_ERROR,
    message: `Unsupported lang: ${raw}`,
    status: HttpStatus.BAD_REQUEST,
  });
}

/**
 * Localized text with fallback: requested → the other locale → `fallback`
 * (usually the canonical English column or `''`). Untranslated content
 * degrades to English instead of vanishing. Pass `fallback: null` for fields
 * whose contract keeps `null` (no empty-string coercion).
 */
export function pickLocaleText(
  en: string | null | undefined,
  vi: string | null | undefined,
  lang: SupportedLocale,
  fallback: string | null = '',
): string | null {
  const primary = lang === 'vn' ? vi : en;
  const secondary = lang === 'vn' ? en : vi;
  return primary ?? secondary ?? fallback;
}
