import {
  ShowtimeDetailResponseSchema,
  ShowtimeSlotResponseSchema,
} from './showtime.response.schema';
import { toShowtimeDateOption } from '../mappers/showtimes.mapper';
import { wallClockTime } from 'src/common/utils/showtime-fixture';

function detailRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'st-1',
    date: new Date('2026-10-13T00:00:00.000Z'),
    // Wall clock in the UTC fields: that is how a `time` column decodes.
    startTime: wallClockTime(9, 30),
    endTime: wallClockTime(11, 30),
    format: { name: '2D' },
    movie: {
      id: 'm-1',
      title: 'Interstellar',
      slug: 'interstellar',
      posterUrl: null,
      duration: 169,
      ageRating: { name: 'PG-13' },
    },
    room: {
      id: 'r-1',
      name: 'S1',
      nameVi: null,
      cinema: {
        id: 'cin-1',
        name: 'PrimeSeat Thu Duc',
        address: '123 Vo Van Ngan',
        latitude: 10.85,
        longitude: 106.75,
        badge: null,
      },
    },
    ...overrides,
  };
}

describe('ShowtimeDetailResponseSchema', () => {
  it('formats date/time and keeps nullables per showtime contract', () => {
    expect(ShowtimeDetailResponseSchema.parse(detailRow())).toEqual({
      id: 'st-1',
      date: '2026-10-13',
      startTime: '09:30',
      endTime: '11:30',
      format: '2D',
      movie: {
        id: 'm-1',
        title: 'Interstellar',
        slug: 'interstellar',
        posterUrl: undefined,
        duration: 169,
        ageRating: 'PG-13',
      },
      cinema: {
        id: 'cin-1',
        name: 'PrimeSeat Thu Duc',
        address: '123 Vo Van Ngan',
        latitude: 10.85,
        longitude: 106.75,
        badge: '',
      },
      room: { id: 'r-1', name: 'S1', nameVi: null },
    });
  });
});

describe('ShowtimeSlotResponseSchema', () => {
  it('flattens room refs for grouped rows', () => {
    expect(
      ShowtimeSlotResponseSchema.parse({
        id: 'st-2',
        startTime: wallClockTime(13, 0),
        endTime: wallClockTime(15, 0),
        format: { name: 'IMAX' },
        room: { id: 'r-2', name: 'S2', nameVi: null },
      }),
    ).toEqual({
      id: 'st-2',
      startTime: '13:00',
      endTime: '15:00',
      format: 'IMAX',
      roomId: 'r-2',
      roomName: 'S2',
      roomNameVi: null,
    });
  });
});

describe('toShowtimeDateOption', () => {
  it('maps a distinct-date record to a strip option (en)', () => {
    expect(
      toShowtimeDateOption({ date: new Date(Date.UTC(2026, 9, 9)) }),
    ).toEqual({
      date: '2026-10-09',
      dayOfWeek: 'FRI',
      day: 9,
      month: 10,
      hasShowtimes: true,
    });
  });

  it('localizes the weekday token for vn', () => {
    const option = toShowtimeDateOption(
      { date: new Date(Date.UTC(2026, 9, 9)) },
      'vn',
    );
    expect(option.date).toBe('2026-10-09');
    expect(option.dayOfWeek).not.toBe('FRI');
    expect(option.hasShowtimes).toBe(true);
  });
});
