import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** Raw showtime-format lookup row; `nameVi` may be null until translated. */
const MovieFormatRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
});

/** Flat movie-format option `{ id, name }` localized via `pickLocaleText`. */
export const makeMovieFormatResponseSchema = (lang: SupportedLocale) =>
  MovieFormatRowSchema.transform((row) => ({
    id: row.id,
    name: pickLocaleText(row.name, row.nameVi, lang, row.name),
  }));

export type MovieFormatResponse = z.output<
  ReturnType<typeof makeMovieFormatResponseSchema>
>;
