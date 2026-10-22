import { formatTime } from './format-time';

describe('formatTime', () => {
  it('formats the UTC (wall clock) fields as a zero-padded HH:mm', () => {
    expect(formatTime(new Date(Date.UTC(2026, 0, 10, 9, 5)))).toBe('09:05');
    expect(formatTime(new Date(Date.UTC(2026, 0, 10, 14, 30)))).toBe('14:30');
    expect(formatTime(new Date(Date.UTC(2026, 0, 10, 0, 0)))).toBe('00:00');
  });

  it('truncates a time string to HH:mm (never zone-converts)', () => {
    expect(formatTime('14:30')).toBe('14:30');
    expect(formatTime('14:30:00')).toBe('14:30');
  });

  it('leaves an already-short string untouched', () => {
    expect(formatTime('9:5')).toBe('9:5');
  });
});
