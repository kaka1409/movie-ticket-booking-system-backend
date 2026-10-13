import { makeComboResponseSchema } from './combo.response.schema';

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c-1',
    name: 'Popcorn + Coke',
    nameVi: 'Bắp rang + Coca',
    description: 'Large popcorn with 2 cokes',
    descriptionVi: null,
    price: { valueOf: () => 129000 },
    image: 'https://img/combo.png',
    tag: 'BEST_SELLER',
    createdAt: new Date(),
    ...overrides,
  };
}

describe('makeComboResponseSchema(en)', () => {
  it('converts Decimal price and strips internal fields', () => {
    expect(makeComboResponseSchema('en').parse(row())).toEqual({
      id: 'c-1',
      name: 'Popcorn + Coke',
      description: 'Large popcorn with 2 cokes',
      price: 129000,
      image: 'https://img/combo.png',
      tag: 'BEST_SELLER',
    });
  });

  it('preserves null display fields', () => {
    expect(
      makeComboResponseSchema('en').parse(
        row({ description: null, descriptionVi: null, image: null, tag: null }),
      ),
    ).toEqual({
      id: 'c-1',
      name: 'Popcorn + Coke',
      description: null,
      price: 129000,
      image: null,
      tag: null,
    });
  });
});

describe('makeComboResponseSchema(vn)', () => {
  it('prefers Vietnamese copy, falls back per field', () => {
    // nameVi present → vi; descriptionVi null → canonical en.
    expect(makeComboResponseSchema('vn').parse(row())).toEqual({
      id: 'c-1',
      name: 'Bắp rang + Coca',
      description: 'Large popcorn with 2 cokes',
      price: 129000,
      image: 'https://img/combo.png',
      tag: 'BEST_SELLER',
    });
  });

  it('falls back to English when untranslated', () => {
    expect(
      makeComboResponseSchema('vn').parse(row({ nameVi: null })),
    ).toMatchObject({ name: 'Popcorn + Coke' });
  });
});
