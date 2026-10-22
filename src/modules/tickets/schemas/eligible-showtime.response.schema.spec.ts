import { EligibleShowtimeResponseSchema } from './eligible-showtime.response.schema';
import { wallClockTime } from 'src/common/utils/showtime-fixture';

describe('EligibleShowtimeResponseSchema', () => {
  it('renames id, slices date, formats times, and splits cinema/room refs', () => {
    // Wall clock in the UTC fields: that is how a `time` column decodes.
    const startTime = wallClockTime(9, 30);
    const endTime = wallClockTime(11, 30);
    const parsed = EligibleShowtimeResponseSchema.parse({
      id: 'st-9',
      movieId: 'm-1',
      date: new Date(Date.UTC(2026, 9, 13)),
      startTime,
      endTime,
      format: { name: '2D' },
      room: {
        id: 'r-1',
        name: 'S1',
        cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      },
    });

    expect(parsed).toEqual({
      showtimeId: 'st-9',
      date: '2026-10-13',
      startTime: '09:30',
      endTime: '11:30',
      format: '2D',
      cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      room: { id: 'r-1', name: 'S1' },
    });
  });
});
