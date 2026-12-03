import { CinemasService } from './cinemas.service';
import type { CinemasRepository } from './cinemas.repository';
import type { CacheInvalidationService } from 'src/common/cache/cache-invalidation.service';

// The generated Prisma client is ESM-only under jest — the repository is
// replaced by a fake, so the modules it pulls in are mocked away.
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/generated/prisma/client', () => ({
  Prisma: {},
}));
jest.mock('src/common/cache/cache-invalidation.service', () => ({
  CacheInvalidationService: class CacheInvalidationService {
    invalidateNamespaces = () => Promise.resolve();
  },
}));

const ROOM_ID = 'room-1';
const SEAT_TYPE_ID = 'type-standard';

function roomRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ROOM_ID,
    name: 'Room 1',
    nameVi: null,
    seatColumnCount: 12,
    cinemaId: 'cinema-1',
    cinema: { id: 'cinema-1', name: 'PrimeSeat' },
    _count: { showtimes: 0, seats: 0 },
    ...overrides,
  };
}

function harness(
  options: {
    room?: Record<string, unknown> | null;
    showtimes?: number;
    configs?: Record<string, unknown>[];
  } = {},
) {
  const calls: Record<string, unknown[]> = {
    replaceRoomLayout: [],
    setRoomSeatColumnCount: [],
    invalidate: [],
  };

  const txClient = { __tx: true };
  const repository = {
    getRoomWithCounts: () =>
      Promise.resolve(options.room === undefined ? roomRow() : options.room),
    countRoomShowtimes: () => Promise.resolve(options.showtimes ?? 0),
    getSeatTypes: () =>
      Promise.resolve([{ id: SEAT_TYPE_ID, name: 'Standard' }]),
    getRoomSeatLayout: () => Promise.resolve(options.configs ?? []),
    withTransaction: (fn: (client: unknown) => Promise<unknown>) =>
      fn(txClient),
    replaceRoomLayout: (
      roomId: string,
      segments: unknown,
      seats: unknown,
      client: unknown,
    ) => {
      calls.replaceRoomLayout.push({ roomId, segments, seats, client });
      return Promise.resolve();
    },
    setRoomSeatColumnCount: (
      roomId: string,
      seatColumnCount: number | null,
      client: unknown,
    ) => {
      calls.setRoomSeatColumnCount.push({
        roomId,
        seatColumnCount,
        client,
      });
      return Promise.resolve();
    },
  };

  const cacheInvalidation = {
    invalidateNamespaces: (...namespaces: string[]) => {
      calls.invalidate.push(namespaces);
      return Promise.resolve();
    },
  };

  const service = new CinemasService(
    repository as unknown as CinemasRepository,
    cacheInvalidation as unknown as CacheInvalidationService,
  );

  return { service, calls };
}

describe('CinemasService.setSeatLayout', () => {
  it('persists seatColumnCount inside the layout transaction', async () => {
    const { service, calls } = harness();

    await service.setSeatLayout(ROOM_ID, {
      rows: [
        {
          rowLabel: 'A',
          segments: [{ start: 1, end: 4, seatTypeId: SEAT_TYPE_ID }],
        },
      ],
      seatColumnCount: 12,
    });

    expect(calls.setRoomSeatColumnCount).toEqual([
      {
        roomId: ROOM_ID,
        seatColumnCount: 12,
        client: { __tx: true },
      },
    ]);
    // Same transaction client as the segment swap.
    expect(calls.replaceRoomLayout[0]).toMatchObject({
      roomId: ROOM_ID,
      client: { __tx: true },
    });
  });

  it('resets seatColumnCount to null when the write omits it', async () => {
    const { service, calls } = harness();

    await service.setSeatLayout(ROOM_ID, {
      rows: [],
    });

    expect(calls.setRoomSeatColumnCount[0]).toMatchObject({
      seatColumnCount: null,
    });
  });

  it('accepts non-contiguous seat numbers and only creates seats for covered numbers', async () => {
    const { service, calls } = harness();

    await service.setSeatLayout(ROOM_ID, {
      rows: [
        {
          rowLabel: 'A',
          // Gap at seats 3-4: two segments covering 1-2 and 5-6.
          segments: [
            { start: 1, end: 2, seatTypeId: SEAT_TYPE_ID },
            { start: 5, end: 6, seatTypeId: SEAT_TYPE_ID },
          ],
        },
      ],
      seatColumnCount: 8,
    });

    const layoutCall = calls.replaceRoomLayout[0] as {
      segments: {
        rowLabel: string;
        segmentStart: number;
        segmentEnd: number;
      }[];
      seats: { rowLabel: string; seatNumber: number }[];
    };
    expect(layoutCall.segments).toEqual([
      {
        rowLabel: 'A',
        segmentStart: 1,
        segmentEnd: 2,
        seatTypeId: SEAT_TYPE_ID,
      },
      {
        rowLabel: 'A',
        segmentStart: 5,
        segmentEnd: 6,
        seatTypeId: SEAT_TYPE_ID,
      },
    ]);
    expect(layoutCall.seats.map((seat) => seat.seatNumber)).toEqual([
      1, 2, 5, 6,
    ]);
  });
});

describe('CinemasService.getSeatLayout', () => {
  it('exposes the room seatColumnCount on the admin layout payload', async () => {
    const { service } = harness({
      configs: [
        {
          rowLabel: 'A',
          segmentStart: 1,
          segmentEnd: 2,
          seatTypeId: SEAT_TYPE_ID,
          seatType: { id: SEAT_TYPE_ID, name: 'Standard' },
        },
      ],
    });

    const layout = await service.getSeatLayout(ROOM_ID);

    expect(layout.seatColumnCount).toBe(12);
    expect(layout.rows[0].segments[0]).toMatchObject({
      start: 1,
      end: 2,
      seatTypeId: SEAT_TYPE_ID,
    });
  });

  it('answers null seatColumnCount for a legacy room', async () => {
    const { service } = harness({ room: roomRow({ seatColumnCount: null }) });

    const layout = await service.getSeatLayout(ROOM_ID);

    expect(layout.seatColumnCount).toBeNull();
  });
});
