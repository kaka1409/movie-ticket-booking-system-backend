import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** Raw age-rating lookup row; `nameVi` may be null until translated. */
const AgeRatingRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
});

/** Flat age-rating option `{ id, name }` localized via `pickLocaleText`. */
export const makeAgeRatingResponseSchema = (lang: SupportedLocale) =>
  AgeRatingRowSchema.transform((row) => ({
    id: row.id,
    name: pickLocaleText(row.name, row.nameVi, lang, row.name),
  }));

export type AgeRatingResponse = z.output<
  ReturnType<typeof makeAgeRatingResponseSchema>
>;
