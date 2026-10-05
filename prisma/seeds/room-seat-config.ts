import { PrismaClient } from '@prisma/client';
import { CinemaRoomRecord } from './cinemas';

interface SeatRowConfig {
  rowLabel: string;
  seatTypeName: string;
  segments: { start: number; end: number }[];
}

const SEAT_ROWS: SeatRowConfig[] = [
  { rowLabel: 'A', seatTypeName: 'Standard', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'B', seatTypeName: 'Standard', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'C', seatTypeName: 'Standard', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'D', seatTypeName: 'VIP', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'E', seatTypeName: 'VIP', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'F', seatTypeName: 'VIP', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'G', seatTypeName: 'Standard', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'H', seatTypeName: 'Standard', segments: [{ start: 1, end: 5 }, { start: 6, end: 10 }] },
  { rowLabel: 'I', seatTypeName: 'SweetBox', segments: [{ start: 1, end: 2 }, { start: 3, end: 4 }, { start: 5, end: 6 }, { start: 7, end: 8 }] },
  { rowLabel: 'J', seatTypeName: 'SweetBox', segments: [{ start: 1, end: 2 }, { start: 3, end: 4 }, { start: 5, end: 6 }, { start: 7, end: 8 }] },
];

export async function seedRoomSeatConfig(
  prisma: PrismaClient,
  rooms: CinemaRoomRecord[],
  seatTypeMap: Record<string, string>,
) {
  console.log('  Seeding room seat configs & seats...');

  let configCount = 0;
  let seatCount = 0;

  for (const room of rooms) {
    for (const row of SEAT_ROWS) {
      const seatTypeId = seatTypeMap[row.seatTypeName];
      if (!seatTypeId) continue;

      for (const seg of row.segments) {
        const existing = await prisma.roomSeatConfig.findFirst({
          where: { roomId: room.roomId, rowLabel: row.rowLabel, segmentStart: seg.start },
        });
        if (!existing) {
          await prisma.roomSeatConfig.create({
            data: {
              roomId: room.roomId,
              rowLabel: row.rowLabel,
              segmentStart: seg.start,
              segmentEnd: seg.end,
              seatTypeId,
            },
          });
        }
        configCount++;
      }

      const colStart = row.segments[0].start;
      const colEnd = row.segments[row.segments.length - 1].end;
      for (let col = colStart; col <= colEnd; col++) {
        const existingSeat = await prisma.seat.findFirst({
          where: { roomId: room.roomId, rowLabel: row.rowLabel, seatNumber: col },
        });
        if (!existingSeat) {
          await prisma.seat.create({
            data: {
              roomId: room.roomId,
              seatTypeId,
              rowLabel: row.rowLabel,
              seatNumber: col,
            },
          });
        }
        seatCount++;
      }
    }
  }

  console.log(`  ✓ ${configCount} room seat configs, ${seatCount} seats seeded`);
}
