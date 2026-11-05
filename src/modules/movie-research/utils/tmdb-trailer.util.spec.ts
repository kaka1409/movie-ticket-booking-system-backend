import { pickTrailerUrl } from './tmdb-trailer.util';

describe('pickTrailerUrl', () => {
  it('prefers an official English trailer over a teaser', () => {
    expect(
      pickTrailerUrl({
        results: [
          { key: 'TEASER00001', site: 'YouTube', type: 'Teaser' },
          {
            key: 'OFFICIAL001',
            site: 'YouTube',
            type: 'Trailer',
            official: true,
            iso_639_1: 'en',
          },
        ],
      }),
    ).toBe('https://www.youtube.com/watch?v=OFFICIAL001');
  });

  it('accepts a trailer that is not flagged official', () => {
    expect(
      pickTrailerUrl({
        results: [{ key: 'TRAILER0001', site: 'YouTube', type: 'Trailer' }],
      }),
    ).toBe('https://www.youtube.com/watch?v=TRAILER0001');
  });

  it('ignores non-YouTube sites and non-trailer types', () => {
    expect(
      pickTrailerUrl({
        results: [
          { key: 'vimeo-key-1', site: 'Vimeo', type: 'Trailer' },
          { key: 'BLOOPERS001', site: 'YouTube', type: 'Blooper' },
        ],
      }),
    ).toBeNull();
  });

  it('returns null without any usable video', () => {
    expect(pickTrailerUrl(null)).toBeNull();
    expect(pickTrailerUrl({})).toBeNull();
    expect(pickTrailerUrl({ results: [] })).toBeNull();
  });

  it('skips keys that cannot be a YouTube id', () => {
    expect(
      pickTrailerUrl({
        results: [{ key: 'x', site: 'YouTube', type: 'Trailer' }],
      }),
    ).toBeNull();
  });
});
