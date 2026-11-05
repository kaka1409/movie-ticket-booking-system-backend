import type { MovieViewInput } from '../interfaces/movie-view-input.interface';
import { mapMovie } from './movies.mapper';

describe('movies.mapper', () => {
  const base: MovieViewInput = {
    id: 'movie-1',
    title: 'Dune',
    slug: 'dune',
    rating: { valueOf: () => 8.4 },
    duration: 155,
    posterUrl: '/dune.jpg',
    synopsis: 'A desert planet',
    synopsisVi: 'Hanh tinh cat',
    releaseDate: new Date('2026-03-01T00:00:00.000Z'),
    genres: [
      { genre: { name: 'Sci-Fi', nameVi: 'Khoa hoc vien tuong' } },
      { genre: { name: 'Adventure', nameVi: null } },
    ],
    castMembers: [
      {
        castMember: { name: 'Timothee', imageUrl: '/t.jpg' },
        roleName: 'Paul',
      },
    ],
  };

  it('joins localized genres into `genre` and `genres`', () => {
    const result = mapMovie({ ...base, genres: base.genres }, 'vn');
    expect(result.genres).toEqual(['Khoa hoc vien tuong', 'Adventure']);
    expect(result.genre).toBe('Khoa hoc vien tuong, Adventure');
  });

  it('coerces a Decimal-like rating to a number', () => {
    expect(mapMovie(base, 'en').rating).toBe(8.4);
  });

  it('keeps a missing review score as null instead of 0', () => {
    expect(mapMovie({ ...base, rating: null }, 'en').rating).toBeNull();
  });

  it('defaults duration to 0 and poster to undefined when null', () => {
    const result = mapMovie({ ...base, duration: null, posterUrl: null }, 'en');
    expect(result.duration).toBe(0);
    expect(result.posterUrl).toBeUndefined();
    expect(result.src).toBeUndefined();
  });

  it('formats Date releaseDate as YYYY-MM-DD and passes strings through', () => {
    expect(mapMovie(base, 'en').releaseDate).toBe('2026-03-01');
    expect(
      mapMovie({ ...base, releaseDate: '2026-04-02' }, 'en').releaseDate,
    ).toBe('2026-04-02');
    expect(mapMovie({ ...base, releaseDate: null }, 'en').releaseDate).toBe('');
  });

  it('maps cast members with name, role and image src', () => {
    expect(mapMovie(base, 'en').cast).toEqual([
      { name: 'Timothee', role: 'Paul', src: '/t.jpg' },
    ]);
  });

  it('falls back to the canonical text when the locale translation is missing', () => {
    expect(mapMovie({ ...base, synopsisVi: null }, 'vn').synopsis).toBe(
      'A desert planet',
    );
  });

  it('returns empty collections when relations are absent', () => {
    const result = mapMovie(
      { id: 'm', title: 't', genres: null, castMembers: null },
      'en',
    );
    expect(result.genres).toEqual([]);
    expect(result.cast).toEqual([]);
  });

  it('passes the trailer link through and hides a missing one', () => {
    expect(
      mapMovie({ ...base, trailerUrl: 'https://youtu.be/x' }, 'en').trailerUrl,
    ).toBe('https://youtu.be/x');
    expect(mapMovie(base, 'en').trailerUrl).toBeUndefined();
  });
});
