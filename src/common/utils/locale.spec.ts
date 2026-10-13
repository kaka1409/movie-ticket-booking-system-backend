import {
  DEFAULT_LOCALE,
  pickLocaleText,
  resolveLocale,
  resolveLocaleOrThrow,
} from './locale';

describe('resolveLocale', () => {
  it('defaults an absent lang to en', () => {
    expect(resolveLocale(undefined)).toBe('en');
    expect(resolveLocale('vn')).toBe('vn');
    expect(DEFAULT_LOCALE).toBe('en');
  });
});

describe('resolveLocaleOrThrow', () => {
  it('accepts en/vn and defaults absent', () => {
    expect(resolveLocaleOrThrow(undefined)).toBe('en');
    expect(resolveLocaleOrThrow('en')).toBe('en');
    expect(resolveLocaleOrThrow('vn')).toBe('vn');
  });

  it('rejects unknown codes with 400 VALIDATION_ERROR', () => {
    let caught: unknown;
    try {
      resolveLocaleOrThrow('vi');
    } catch (error: unknown) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: 'VALIDATION_ERROR', status: 400 });
  });
});

describe('pickLocaleText', () => {
  it('prefers the requested locale', () => {
    expect(pickLocaleText('Hello', 'Xin chào', 'vn', '')).toBe('Xin chào');
    expect(pickLocaleText('Hello', 'Xin chào', 'en', '')).toBe('Hello');
  });

  it('falls back to the other locale, then the fallback', () => {
    expect(pickLocaleText('Hello', null, 'vn', '')).toBe('Hello');
    expect(pickLocaleText(null, 'Xin chào', 'en', '')).toBe('Xin chào');
    expect(pickLocaleText(null, null, 'vn', 'fb')).toBe('fb');
    expect(pickLocaleText(undefined, undefined, 'en')).toBe('');
  });
});
