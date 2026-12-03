import { z } from 'zod';

/** One seat-number range in a row; `seatTypeId` is what a write sends back. */
const AdminSeatLayoutSegmentSchema = z.object({
  start: z.number().int(),
  end: z.number().int(),
  seatTypeId: z.string(),
  /** Denormalised at read time so the editor can label the picker. */
  seatTypeName: z.string(),
});

const AdminSeatLayoutRowSchema = z.object({
  rowLabel: z.string(),
  segments: z.array(AdminSeatLayoutSegmentSchema),
});

/**
 * Round-trip shape of `GET`/`POST /rooms/:id/seat-layout`: `rows` is exactly the
 * `SetSeatLayoutDto` payload, so the editor loads, edits and posts the same
 * structure. A room that never had a layout answers `rows: []`, not 404.
 */
export const AdminSeatLayoutResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().nullable(),
  /** Editor grid width in seat columns; null = legacy layout, gaps unsupported. */
  seatColumnCount: z.number().int().nullable(),
  cinemaId: z.string(),
  cinemaName: z.string(),
  rows: z.array(AdminSeatLayoutRowSchema),
});

export type AdminSeatLayoutResponse = z.infer<
  typeof AdminSeatLayoutResponseSchema
>;
