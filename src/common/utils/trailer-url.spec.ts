import { parseTrailerUrl } from './trailer-url';

describe('parseTrailerUrl', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s', 'dQw4w9WgXcQ'],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/live/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['  https://youtu.be/dQw4w9WgXcQ  ', 'dQw4w9WgXcQ'],
  ])('resolves youtube %s', (raw, videoId) => {
    expect(parseTrailerUrl(raw)).toEqual({ provider: 'youtube', videoId });
  });

  it.each([
    ['https://vimeo.com/123456789', '123456789'],
    ['https://www.vimeo.com/123456789', '123456789'],
    ['https://player.vimeo.com/video/123456789', '123456789'],
  ])('resolves vimeo %s', (raw, videoId) => {
    expect(parseTrailerUrl(raw)).toEqual({ provider: 'vimeo', videoId });
  });

  it.each([
    [''],
    ['   '],
    ['not a url'],
    ['ftp://youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://evil.example.com/watch?v=dQw4w9WgXcQ'],
    ['https://youtube.com/watching'],
    ['https://youtube.com/watch?v=short'],
    ['https://vimeo.com/123456789/abcdef123'],
    ['https://player.vimeo.com/video/'],
  ])('rejects %s', (raw) => {
    expect(parseTrailerUrl(raw)).toBeNull();
  });

  it('treats nullish input as absent', () => {
    expect(parseTrailerUrl(null)).toBeNull();
    expect(parseTrailerUrl(undefined)).toBeNull();
  });
});
