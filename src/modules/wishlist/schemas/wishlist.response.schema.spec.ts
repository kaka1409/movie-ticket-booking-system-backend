import { makeWishlistItemSchema } from './wishlist.response.schema';

function row(overrides: Record<string, unknown> = {}) {
  return {
    movieId: 'm-1',
    createdAt: new Date('2026-10-01T10:00:00.000Z'),
    movie: {
      id: 'm-1',
      slug: 'interstellar',
      title: 'Interstellar',
      posterUrl: 'https://img/interstellar.jpg',
      rating: { valueOf: () => 8.7 },
      duration: 169,
      ageRating: { name: 'PG-13' },
      status: 'now_showing',
      releaseDate: new Date('2014-11-07'),
      genres: [
        { genre: { name: 'Sci-Fi', nameVi: 'Khoa Học Viễn Tưởng' } },
        { genre: null },
      ],
    },
    ...overrides,
  };
}

describe('makeWishlistItemSchema(en)', () => {
  it('shapes the entry with the movie card payload', () => {
    expect(makeWishlistItemSchema('en').parse(row())).toEqual({
      movieId: 'm-1',
      addedAt: '2026-10-01T10:00:00.000Z',
      movie: {
        id: 'm-1',
        slug: 'interstellar',
        title: 'Interstellar',
        genre: 'Sci-Fi',
        genres: ['Sci-Fi', ''],
        rating: 8.7,
        duration: 169,
        src: 'https://img/interstellar.jpg',
        posterUrl: 'https://img/interstellar.jpg',
        status: 'now_showing',
        ageRating: 'PG-13',
        releaseDate: '2014-11-07',
      },
    });
  });

  it('nulls fall back to empty display values', () => {
    expect(
      makeWishlistItemSchema('en').parse(
        row({
          movie: {
            ...(row().movie as Record<string, unknown>),
            posterUrl: null,
            duration: null,
            ageRating: null,
            releaseDate: null,
            genres: [],
          },
        }),
      ),
    ).toMatchObject({
      movie: {
        genre: '',
        duration: 0,
        src: undefined,
        ageRating: '',
        releaseDate: '',
      },
    });
  });

  it('keeps an unreviewed movie rating as null', () => {
    expect(
      makeWishlistItemSchema('en').parse(
        row({
          movie: {
            ...(row().movie as Record<string, unknown>),
            rating: null,
          },
        }),
      ),
    ).toMatchObject({ movie: { rating: null } });
  });
});

describe('makeWishlistItemSchema(vn)', () => {
  it('prefers Vietnamese genre names', () => {
    expect(makeWishlistItemSchema('vn').parse(row())).toMatchObject({
      movie: {
        genre: 'Khoa Học Viễn Tưởng',
        genres: ['Khoa Học Viễn Tưởng', ''],
      },
    });
  });
});
