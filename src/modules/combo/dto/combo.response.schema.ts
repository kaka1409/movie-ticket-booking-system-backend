import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Combo catalog row for `GET /combos?lang=` (snack step).
 *
 * `name`/`description` resolve per locale with fallback to the canonical
 * English columns; `null`s are preserved (no `?? ''` coercion), matching the
 * old hand mapper and the FE `ComboItem` contract.
 */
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
