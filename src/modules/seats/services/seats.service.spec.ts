import { SeatsService } from './seats.service';
import type { SeatsRepository } from '../seats.repository';
import type { SeatHoldsService } from './seat-holds.service';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

// seat-holds.service pulls in the Redis integration — the seat map only needs
// its hold-owner lookup, which the fake below provides.
jest.mock('./seat-holds.service', () => ({
  SeatHoldsService: class SeatHoldsService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {},
}));

const SHOWTIME_ID = 'showtime-1';
const ROOM_ID = 'room-1';

function seatRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'seat-1',
    rowLabel: 'A',
    seatNumber: 1,
    seatTypeId: 'type-standard',
    seatType: { name: 'Standard', basePrice: 60000 },
    ...overrides,
  };
}

function harness(
  options: {
    seatColumnCount?: number | null;
    configs?: Record<string, unknown>[];
    seats?: Record<string, unknown>[];
  } = {},
) {
  const repository = {
    getShowtimeRoom: () =>
      Promise.resolve({
        id: SHOWTIME_ID,
        roomId: ROOM_ID,
        room: { seatColumnCount: options.seatColumnCount ?? null },
      }),
    getRoomSeatConfigs: () => Promise.resolve(options.configs ?? []),
    getRoomSeatsWithType: () => Promise.resolve(options.seats ?? []),
    getSeatTypes: () =>
      Promise.resolve([
        { id: 'type-standard', name: 'Standard', basePrice: 60000 },
        { id: 'type-vip', name: 'VIP', basePrice: 90000 },
        { id: 'type-sweetbox', name: 'SweetBox', basePrice: 200000 },
      ]),
    getCommittedReservations: () => Promise.resolve([]),
  };

  const seatHolds = {
    getSeatHoldOwners: () => Promise.resolve(new Map<string, string>()),
  };

  const service = new SeatsService(
    repository as unknown as SeatsRepository,
    seatHolds as unknown as SeatHoldsService,
    {} as CacheInvalidationService,
  );

  return { service };
}

describe('SeatsService.getSeatMap', () => {
  it('exposes the room seatColumnCount on the seat map payload', async () => {
    const { service } = harness({
      seatColumnCount: 10,
      configs: [
        {
          rowLabel: 'A',
          segmentStart: 1,
          segmentEnd: 2,
          seatTypeId: 'type-standard',
        },
      ],
      seats: [
        seatRow({ id: 's1', seatNumber: 1 }),
        seatRow({ id: 's2', seatNumber: 2 }),
      ],
    });

    const map = await service.getSeatMap(SHOWTIME_ID);

    expect(map.seatColumnCount).toBe(10);
    expect(map.rows[0].segments.flat().map((cell) => cell.col)).toEqual([1, 2]);
  });

  it('answers null seatColumnCount for a legacy room', async () => {
    const { service } = harness({ seatColumnCount: null });

    const map = await service.getSeatMap(SHOWTIME_ID);

    expect(map.seatColumnCount).toBeNull();
  });

  it('emits cells only for seat numbers covered by segments (gaps stay empty)', async () => {
    const { service } = harness({
      seatColumnCount: 8,
      configs: [
        {
          rowLabel: 'A',
          segmentStart: 1,
          segmentEnd: 2,
          seatTypeId: 'type-standard',
        },
        {
          rowLabel: 'A',
          segmentStart: 5,
          segmentEnd: 6,
          seatTypeId: 'type-standard',
        },
      ],
      seats: [
        seatRow({ id: 's1', seatNumber: 1 }),
        seatRow({ id: 's2', seatNumber: 2 }),
        seatRow({ id: 's5', seatNumber: 5 }),
        seatRow({ id: 's6', seatNumber: 6 }),
      ],
    });

    const map = await service.getSeatMap(SHOWTIME_ID);

    const cols = map.rows[0].segments.flat().map((cell) => cell.col);
    expect(cols).toEqual([1, 2, 5, 6]);
  });
});
