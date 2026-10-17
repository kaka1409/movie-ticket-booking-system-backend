import {
  FoodCategoryResponseSchema,
  makeFoodItemResponseSchema,
} from './food.response.schema';

describe('makeFoodItemResponseSchema', () => {
  const row = {
    id: 'f-1',
    name: 'Caramel Popcorn',
    nameVi: 'Bắp rang caramel',
    category: 'popcorn',
    price: { valueOf: () => 65000 },
    image: null,
    createdAt: new Date(),
  };

  it('maps en with Decimal conversion', () => {
    expect(makeFoodItemResponseSchema('en').parse(row)).toEqual({
      id: 'f-1',
      name: 'Caramel Popcorn',
      category: 'popcorn',
      price: 65000,
      image: null,
    });
  });

  it('maps vn with fallback to canonical', () => {
    expect(makeFoodItemResponseSchema('vn').parse(row)).toEqual({
      id: 'f-1',
      name: 'Bắp rang caramel',
      category: 'popcorn',
      price: 65000,
      image: null,
    });
    expect(
      makeFoodItemResponseSchema('vn').parse({ ...row, nameVi: null }),
    ).toMatchObject({ name: 'Caramel Popcorn' });
  });
});

describe('FoodCategoryResponseSchema', () => {
  it('passes id/label options through', () => {
    expect(
      FoodCategoryResponseSchema.parse({ id: 'drinks', label: 'Drinks' }),
    ).toEqual({ id: 'drinks', label: 'Drinks' });
  });
});
