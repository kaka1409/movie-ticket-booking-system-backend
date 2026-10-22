import { findIncompleteSweetboxSegments } from './sweetbox-policy.util';

// ESM-only @nestjs/config and the generated Prisma client cannot load under
// jest; this spec only exercises the pure rule.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('src/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

function seat(
  rowLabel: string,
  seatNumber: number,
  type = 'SweetBox',
): {
  id: string;
  rowLabel: string;
  seatNumber: number;
  seatType: { name: string };
} {
  return {
    id: `${rowLabel}${seatNumber}`,
    rowLabel,
    seatNumber,
    seatType: { name: type },
  };
}

const pairConfig = { rowLabel: 'J', segmentStart: 7, segmentEnd: 8 };

describe('findIncompleteSweetboxSegments (F6)', () => {
  const seats = [seat('J', 7), seat('J', 8), seat('A', 1, 'Standard')];

  it('accepts a fully selected pair', () => {
    expect(
      findIncompleteSweetboxSegments(
        [pairConfig],
        seats,
        new Set(['J7', 'J8']),
      ),
    ).toEqual([]);
  });

  it('reports a half-selected pair', () => {
    expect(
      findIncompleteSweetboxSegments([pairConfig], seats, new Set(['J7'])),
    ).toEqual([pairConfig]);
  });

  it('ignores a pair nobody selected', () => {
    expect(
      findIncompleteSweetboxSegments([pairConfig], seats, new Set(['A1'])),
    ).toEqual([]);
  });

  it('reports only the incomplete cell when two pairs are involved', () => {
    const configs = [
      pairConfig,
      { rowLabel: 'K', segmentStart: 1, segmentEnd: 2 },
    ];
    const room = [...seats, seat('K', 1), seat('K', 2)];

    expect(
      findIncompleteSweetboxSegments(
        configs,
        room,
        new Set(['J7', 'J8', 'K1']),
      ),
    ).toEqual([{ rowLabel: 'K', segmentStart: 1, segmentEnd: 2 }]);
  });

  it('ignores non-SweetBox segments', () => {
    const configs = [{ rowLabel: 'A', segmentStart: 1, segmentEnd: 1 }];

    expect(
      findIncompleteSweetboxSegments(configs, seats, new Set(['A1'])),
    ).toEqual([]);
  });

  it('requires every seat of a larger SweetBox cell', () => {
    const configs = [{ rowLabel: 'L', segmentStart: 1, segmentEnd: 4 }];
    const room = [seat('L', 1), seat('L', 2), seat('L', 3), seat('L', 4)];

    expect(
      findIncompleteSweetboxSegments(
        configs,
        room,
        new Set(['L1', 'L2', 'L3']),
      ),
    ).toEqual(configs);
    expect(
      findIncompleteSweetboxSegments(
        configs,
        room,
        new Set(['L1', 'L2', 'L3', 'L4']),
      ),
    ).toEqual([]);
  });
});
