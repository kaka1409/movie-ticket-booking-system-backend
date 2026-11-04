import { ReviewResponseSchema } from './review.response.schema';

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r-1',
    userId: 'u-1',
    rating: 5,
    comment: 'Hay!',
    upvoteCount: 3,
    downvoteCount: 1,
    createdAt: new Date('2026-10-01T10:00:00.000Z'),
    user: { id: 'u-1', fullname: 'Nguyen Van A', avatarUrl: null },
    movieId: 'm-1',
    ...overrides,
  };
}

describe('ReviewResponseSchema', () => {
  it('maps a full row and strips relation extras', () => {
    expect(ReviewResponseSchema.parse(row())).toEqual({
      id: 'r-1',
      userId: 'u-1',
      rating: 5,
      comment: 'Hay!',
      upvoteCount: 3,
      downvoteCount: 1,
      createdAt: '2026-10-01T10:00:00.000Z',
      user: { id: 'u-1', name: 'Nguyen Van A', avatarUrl: '' },
    });
  });

  it('falls back null comment and avatar to empty string', () => {
    expect(
      ReviewResponseSchema.parse(
        row({
          comment: null,
          user: { id: 'u-2', fullname: 'B', avatarUrl: 'https://img/b.png' },
        }),
      ),
    ).toEqual({
      id: 'r-1',
      userId: 'u-1',
      rating: 5,
      comment: '',
      upvoteCount: 3,
      downvoteCount: 1,
      createdAt: '2026-10-01T10:00:00.000Z',
      user: { id: 'u-2', name: 'B', avatarUrl: 'https://img/b.png' },
    });
  });
});
