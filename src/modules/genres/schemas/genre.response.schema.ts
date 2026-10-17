import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** Raw genre lookup row; `nameVi` may be null until translated. */
const GenreRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
});

/** Flat genre option `{ id, name }` localized via `pickLocaleText`. */
export const makeGenreResponseSchema = (lang: SupportedLocale) =>
  GenreRowSchema.transform((row) => ({
    id: row.id,
    name: pickLocaleText(row.name, row.nameVi, lang, row.name),
  }));

export type GenreResponse = z.output<
  ReturnType<typeof makeGenreResponseSchema>
>;
