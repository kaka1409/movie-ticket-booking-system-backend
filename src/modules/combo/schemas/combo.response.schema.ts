import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/** Combo row for GET /combos?lang=: name/description per-locale with EN fallback; nulls preserved. */
const ComboResponseRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
  description: z.string().nullable(),
  descriptionVi: z.string().nullable(),
  price: z.unknown().transform((value) => Number(value)),
  image: z.string().nullable(),
  tag: z.string().nullable(),
});

export const makeComboResponseSchema = (lang: SupportedLocale) =>
  ComboResponseRowSchema.transform((row) => ({
    id: row.id,
    name: pickLocaleText(row.name, row.nameVi, lang, row.name),
    description: pickLocaleText(row.description, row.descriptionVi, lang, null),
    price: row.price,
    image: row.image,
    tag: row.tag,
  }));

export type ComboResponse = z.output<
  ReturnType<typeof makeComboResponseSchema>
>;
