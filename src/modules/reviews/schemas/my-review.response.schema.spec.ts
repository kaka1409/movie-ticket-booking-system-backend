import { makeMyReviewSchema } from './my-review.response.schema';

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r-1',
    rating: 5,
    comment: 'Hay!',
    createdAt: new Date('2026-10-01T10:00:00.000Z'),
    movie: {
      id: 'm-1',
      slug: 'interstellar',
      title: 'Interstellar',
      posterUrl: 'https://img/interstellar.jpg',
      genres: [{ genre: { name: 'Sci-Fi', nameVi: 'Khoa Học Viễn Tưởng' } }],
    },
    ...overrides,
  };
}

describe('makeMyReviewSchema(en)', () => {
  it('shapes the review with its movie card', () => {
    expect(makeMyReviewSchema('en').parse(row())).toEqual({
      id: 'r-1',
      rating: 5,
      comment: 'Hay!',
      createdAt: '2026-10-01T10:00:00.000Z',
      movie: {
        id: 'm-1',
        slug: 'interstellar',
        title: 'Interstellar',
        genre: 'Sci-Fi',
        src: 'https://img/interstellar.jpg',
        posterUrl: 'https://img/interstellar.jpg',
      },
    });
  });

  it('falls back null comment and poster', () => {
    expect(
      makeMyReviewSchema('en').parse(
        row({
          comment: null,
          movie: {
            ...(row().movie as Record<string, unknown>),
            posterUrl: null,
          },
        }),
      ),
    ).toMatchObject({
      comment: '',
      movie: { src: undefined, posterUrl: undefined },
    });
  });
});

describe('makeMyReviewSchema(vn)', () => {
  it('prefers Vietnamese genre names', () => {
    expect(makeMyReviewSchema('vn').parse(row())).toMatchObject({
      movie: { genre: 'Khoa Học Viễn Tưởng' },
    });
  });
});
