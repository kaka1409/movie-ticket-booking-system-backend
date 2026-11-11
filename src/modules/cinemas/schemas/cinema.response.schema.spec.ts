import { CinemaWithRoomsResponseSchema } from './cinema.response.schema';

describe('CinemaWithRoomsResponseSchema', () => {
  it('derives roomCount and defaults a missing badge', () => {
    expect(
      CinemaWithRoomsResponseSchema.parse({
        id: 'cin-1',
        name: 'PrimeSeat Thu Duc',
        address: '123 Vo Van Ngan',
        latitude: 10.85,
        longitude: 106.75,
        badge: null,
        rooms: [
          { id: 'r-1', name: 'S1', nameVi: null },
          { id: 'r-2', name: 'S2', nameVi: null },
        ],
        createdAt: new Date(),
      }),
    ).toEqual({
      id: 'cin-1',
      name: 'PrimeSeat Thu Duc',
      address: '123 Vo Van Ngan',
      latitude: 10.85,
      longitude: 106.75,
      badge: '',
      roomCount: 2,
      rooms: [
        { id: 'r-1', name: 'S1', nameVi: null },
        { id: 'r-2', name: 'S2', nameVi: null },
      ],
    });
  });
});
