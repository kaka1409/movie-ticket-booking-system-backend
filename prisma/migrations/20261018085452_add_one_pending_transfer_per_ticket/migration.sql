-- One open transfer per ticket. The create path checks for an existing pending
-- transfer first, but that is check-then-act; this partial unique index is the
-- real arbiter, so two concurrent creates cannot both land. Prisma cannot
-- express partial indexes in schema.prisma (no `where` on @@index), so it lives
-- in raw SQL only — a lost race surfaces as P2002, which
-- TicketTransferService maps back to the same 409 CONFLICT the pre-check throws
-- ("This ticket already has a pending transfer").
CREATE UNIQUE INDEX "ticket_transfer_one_pending_per_ticket"
  ON "ticket_transfer" ("ticket_id")
  WHERE status = 'pending';
