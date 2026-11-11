import { SeatsRepository } from './seats.repository';
import type { PrismaService } from 'src/database/prisma/prisma.service';
import { SeatTypeResponseSchema } from './schemas/seat-type.response.schema';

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
  select?: Record<string, unknown>;
  orderBy?: unknown;
}

describe('SeatsRepository.getSeatTypeCatalog', () => {
  it('reads the three wire columns in name order', async () => {
    const captured: FindManyArgs[] = [];
    const repository = new SeatsRepository({
      seatType: {
        findMany: (args: FindManyArgs) => {
          captured.push(args);
          return Promise.resolve([]);
        },
      },
    } as unknown as PrismaService);

    await repository.getSeatTypeCatalog();

    expect(captured[0]).toEqual({
      select: {
        id: true,
        name: true,
        basePrice: true,
        _count: { select: { seats: true, seatConfigs: true } },
      },
      orderBy: { name: 'asc' },
    });
  });

  it('normalises the Decimal base price to a number', () => {
    // Prisma hands `Decimal` objects over; they have no JSON form of their own.
    expect(
      SeatTypeResponseSchema.parse({
        id: 'type-vip',
        name: 'VIP',
        basePrice: { toString: () => '90000.00' },
        seatCount: 0,
        configCount: 0,
      }),
    ).toEqual({
      id: 'type-vip',
      name: 'VIP',
      basePrice: 90000,
      seatCount: 0,
      configCount: 0,
    });
  });
});
