-- The demo adapter gets its own method so a simulated charge is never recorded
-- as a real provider (a `momo` row must mean money reached MoMo).
--
-- Kept in its own migration on purpose: PostgreSQL cannot *use* a newly added
-- enum value in the same transaction that adds it, so the `payment_method`
-- catalog rows for `simulated` are seeded in the next migration.
ALTER TYPE "PaymentMethod" ADD VALUE 'simulated';
