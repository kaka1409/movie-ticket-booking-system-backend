import { rankRelatedMovies } from './related-movies.mapper';

describe('rankRelatedMovies', () => {
  const base = (
    overrides: Partial<{
      id: string;
      status: string;
      rating: number | null;
      releaseDate: string;
      genres: { genreId: string }[];
    }>,
  ) => ({
    id: 'm',
    status: 'now_showing',
    rating: 7,
    releaseDate: '2026-01-01',
    genres: [] as { genreId: string }[],
    ...overrides,
  });

  it('ranks by shared genre count first', () => {
    const rows = [
      base({ id: 'a', genres: [{ genreId: 'g1' }] }),
      base({ id: 'b', genres: [{ genreId: 'g1' }, { genreId: 'g2' }] }),
    ];
    const result = rankRelatedMovies(rows, {
      genreIds: ['g1', 'g2'],
      status: 'now_showing',
      limit: 2,
    });
    expect(result.map((row) => row.id)).toEqual(['b', 'a']);
  });

  it('breaks ties by same status', () => {
    const rows = [
      base({ id: 'a', status: 'coming_soon', genres: [{ genreId: 'g1' }] }),
      base({ id: 'b', status: 'now_showing', genres: [{ genreId: 'g1' }] }),
    ];
    const result = rankRelatedMovies(rows, {
      genreIds: ['g1'],
      status: 'now_showing',
      limit: 2,
    });
    expect(result.map((row) => row.id)).toEqual(['b', 'a']);
  });

  it('breaks ties by rating', () => {
    const rows = [
      base({ id: 'a', rating: 6, genres: [{ genreId: 'g1' }] }),
      base({ id: 'b', rating: 8, genres: [{ genreId: 'g1' }] }),
    ];
    const result = rankRelatedMovies(rows, {
      genreIds: ['g1'],
      status: 'now_showing',
      limit: 2,
    });
    expect(result.map((row) => row.id)).toEqual(['b', 'a']);
  });

  it('ranks an unrated movie below every rated one', () => {
    const rows = [
      base({ id: 'a', rating: null, genres: [{ genreId: 'g1' }] }),
      base({ id: 'b', rating: 3, genres: [{ genreId: 'g1' }] }),
    ];
    const result = rankRelatedMovies(rows, {
      genreIds: ['g1'],
      status: 'now_showing',
      limit: 2,
    });
    expect(result.map((row) => row.id)).toEqual(['b', 'a']);
  });

  it('slices to limit', () => {
    const rows = [
      base({ id: 'a', genres: [{ genreId: 'g1' }] }),
      base({ id: 'b', genres: [{ genreId: 'g1' }] }),
      base({ id: 'c', genres: [{ genreId: 'g1' }] }),
    ];
    const result = rankRelatedMovies(rows, {
      genreIds: ['g1'],
      status: 'now_showing',
      limit: 2,
    });
    expect(result.map((row) => row.id)).toEqual(['a', 'b']);
  });
});
