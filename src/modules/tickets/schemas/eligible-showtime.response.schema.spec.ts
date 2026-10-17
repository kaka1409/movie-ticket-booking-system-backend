import { EligibleShowtimeResponseSchema } from './eligible-showtime.response.schema';

describe('EligibleShowtimeResponseSchema', () => {
  it('renames id, slices date, and splits cinema/room refs', () => {
    const startTime = new Date('2026-10-13T09:30:00.000Z');
    const endTime = new Date('2026-10-13T11:30:00.000Z');
    const parsed = EligibleShowtimeResponseSchema.parse({
      id: 'st-9',
      movieId: 'm-1',
      date: new Date('2026-10-13T00:00:00.000Z'),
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
      startTime,
      endTime,
      format: '2D',
      cinema: { id: 'cin-1', name: 'PrimeSeat Thu Duc' },
      room: { id: 'r-1', name: 'S1' },
    });
  });
});
