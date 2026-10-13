import { z } from 'zod';
import { pickLocaleText } from 'src/common/utils/locale';
import type { SupportedLocale } from 'src/common/utils/locale';

/**
 * Food catalog shapes: `GET /food-items?lang=` (snack step) and
 * `GET /food-categories?lang=` (id/label options built in the service).
 */
const FoodItemResponseRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
  category: z.string(),
  price: z.unknown().transform((value) => Number(value)),
  image: z.string().nullable(),
});

export const makeFoodItemResponseSchema = (lang: SupportedLocale) =>
  FoodItemResponseRowSchema.transform((row) => ({
    id: row.id,
    name: pickLocaleText(row.name, row.nameVi, lang, row.name),
    category: row.category,
    price: row.price,
    image: row.image,
  }));

export type FoodItemResponse = z.output<
  ReturnType<typeof makeFoodItemResponseSchema>
>;

export const FoodCategoryResponseSchema = z.object({
  id: z.string(),
  label: z.string(),
});

export type FoodCategoryResponse = z.output<typeof FoodCategoryResponseSchema>;
