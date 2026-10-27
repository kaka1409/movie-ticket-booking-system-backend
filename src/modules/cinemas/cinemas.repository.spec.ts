import { CinemasRepository } from './cinemas.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';
import { mapAdminSeatLayout } from './mappers/cinemas.mapper';
import { AdminSeatLayoutResponseSchema } from './schemas/admin-seat-layout.response.schema';

// The generated Prisma client cannot load under jest — the repository is built
// over injected fakes, so the modules it pulls in are mocked away.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
jest.mock('src/generated/prisma/client', () => ({
  Prisma: {},
}));

interface FindManyArgs {
  where: Record<string, unknown>;
  orderBy?: unknown;
  include?: Record<string, unknown>;
  select?: Record<string, unknown>;
}

/** Rows exactly as Prisma returns them for `getRoomSeatLayout`'s include. */
const configRows = [
  {
    id: 'cfg-1',
    roomId: 'room-1',
    rowLabel: 'A',
    segmentStart: 1,
    segmentEnd: 6,
    seatTypeId: 'type-standard',
    seatType: { id: 'type-standard', name: 'Standard' },
  },
  {
    id: 'cfg-2',
    roomId: 'room-1',
    rowLabel: 'A',
    segmentStart: 7,
    segmentEnd: 10,
    seatTypeId: 'type-sweetbox',
    seatType: { id: 'type-sweetbox', name: 'SweetBox' },
  },
];

function makeRepository() {
  const captured: FindManyArgs[] = [];
  const roomSeatConfig = {
    findMany: (args: FindManyArgs) => {
      captured.push(args);
      return Promise.resolve(configRows);
    },
  };
  const repository = new CinemasRepository({
    roomSeatConfig,
  } as unknown as PrismaService);

  return { repository, captured };
}

describe('CinemasRepository.getRoomSeatLayout', () => {
  it('scopes the read to the room and orders rows, then segments', async () => {
    const { repository, captured } = makeRepository();

    await repository.getRoomSeatLayout('room-1');

    expect(captured[0].where).toEqual({ roomId: 'room-1' });
    expect(captured[0].orderBy).toEqual([
      { rowLabel: 'asc' },
      { segmentStart: 'asc' },
    ]);
    expect(captured[0].include).toEqual({
      seatType: { select: { id: true, name: true } },
    });
  });

  it('supplies every field the seat-layout schema requires', async () => {
    const { repository } = makeRepository();
    const rows = await repository.getRoomSeatLayout('room-1');

    const layout = AdminSeatLayoutResponseSchema.parse(
      mapAdminSeatLayout(
        {
          id: 'room-1',
          name: 'Screen 1',
          cinemaId: 'cinema-1',
          cinema: { id: 'cinema-1', name: 'PrimeSeat Thu Duc' },
        },
        rows,
      ),
    );

    expect(layout.rows).toHaveLength(1);
    expect(layout.rows[0].segments).toEqual([
      {
        start: 1,
        end: 6,
        seatTypeId: 'type-standard',
        seatTypeName: 'Standard',
      },
      {
        start: 7,
        end: 10,
        seatTypeId: 'type-sweetbox',
        seatTypeName: 'SweetBox',
      },
    ]);
  });
});
