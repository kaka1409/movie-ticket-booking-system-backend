import { buildEligibleShowtimeResponseSchema } from './eligible-showtime.response.schema';
import { wallClockTime } from 'src/common/utils/showtime-fixture';

const row = {
  id: 'st-9',
  movieId: 'm-1',
  date: new Date(Date.UTC(2026, 9, 13)),
  startTime: wallClockTime(9, 30),
  endTime: wallClockTime(11, 30),
  format: { name: '2D', nameVi: null },
  room: {
    id: 'r-1',
    name: 'S1',
    nameVi: null,
    cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
  },
};

describe('buildEligibleShowtimeResponseSchema', () => {
  it('renames id, slices date, formats times, and splits cinema/room refs', () => {
    // Wall clock in the UTC fields: that is how a `time` column decodes.
    const parsed = buildEligibleShowtimeResponseSchema('r-1', 'en').parse(row);

    expect(parsed).toEqual({
      showtimeId: 'st-9',
      date: '2026-10-13',
      startTime: '09:30',
      endTime: '11:30',
      format: '2D',
      cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      room: { id: 'r-1', name: 'S1', nameVi: null },
      requiresSeatSelection: false,
    });
  });

  it('flags a target room other than the ticket current one', () => {
    const parsed = buildEligibleShowtimeResponseSchema('r-other', 'en').parse(
      row,
    );

    expect(parsed.requiresSeatSelection).toBe(true);
  });

  it('reads the Vietnamese format label when asked for it', () => {
    const parsed = buildEligibleShowtimeResponseSchema('r-1', 'vn').parse({
      ...row,
      format: { name: '2D', nameVi: '2D phụ đề' },
    });

    expect(parsed.format).toBe('2D phụ đề');
  });

  it('falls back to the canonical format name while nameVi is empty', () => {
    const parsed = buildEligibleShowtimeResponseSchema('r-1', 'vn').parse(row);

    expect(parsed.format).toBe('2D');
  });
});
