import { mapAdminSeatLayout } from './cinemas.mapper';
import { AdminSeatLayoutResponseSchema } from '../schemas/admin-seat-layout.response.schema';

const room = {
  id: 'room-1',
  name: 'Screen 1',
  nameVi: null,
  seatColumnCount: 12,
  cinemaId: 'cinema-1',
  cinema: { id: 'cinema-1', name: 'PrimeSeat Thu Duc' },
};

describe('mapAdminSeatLayout', () => {
  it('groups segments under their row, preserving the draw order', () => {
    const layout = AdminSeatLayoutResponseSchema.parse(
      mapAdminSeatLayout(room, [
        {
          rowLabel: 'A',
          segmentStart: 1,
          segmentEnd: 4,
          seatTypeId: 'type-standard',
          seatType: { id: 'type-standard', name: 'Standard' },
        },
        {
          rowLabel: 'A',
          segmentStart: 5,
          segmentEnd: 8,
          seatTypeId: 'type-vip',
          seatType: { id: 'type-vip', name: 'VIP' },
        },
        {
          rowLabel: 'B',
          segmentStart: 1,
          segmentEnd: 3,
          seatTypeId: 'type-standard',
          seatType: { id: 'type-standard', name: 'Standard' },
        },
      ]),
    );

    expect(layout).toEqual({
      id: 'room-1',
      name: 'Screen 1',
      nameVi: null,
      seatColumnCount: 12,
      cinemaId: 'cinema-1',
      cinemaName: 'PrimeSeat Thu Duc',
      rows: [
        {
          rowLabel: 'A',
          segments: [
            {
              start: 1,
              end: 4,
              seatTypeId: 'type-standard',
              seatTypeName: 'Standard',
            },
            { start: 5, end: 8, seatTypeId: 'type-vip', seatTypeName: 'VIP' },
          ],
        },
        {
          rowLabel: 'B',
          segments: [
            {
              start: 1,
              end: 3,
              seatTypeId: 'type-standard',
              seatTypeName: 'Standard',
            },
          ],
        },
      ],
    });
  });

  it('answers an empty row list for a room with no layout', () => {
    expect(mapAdminSeatLayout(room, []).rows).toEqual([]);
  });

  it('falls back to an empty cinema name when the join is absent', () => {
    expect(mapAdminSeatLayout({ ...room, cinema: null }, []).cinemaName).toBe(
      '',
    );
  });
});
