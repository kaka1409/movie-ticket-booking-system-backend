# Docs index

Detail companions to [`../AGENTS.md`](../AGENTS.md) — that file holds the rules an agent must follow; these files hold the *why* and the per-area detail. The code is the source of truth: these docs describe intent and can drift, so verify against the code before relying on a fine detail.

| File | Covers | Read when |
|---|---|---|
| `api-contract.md` | Every HTTP endpoint outside the booking flow + conventions/error catalog | Adding or changing any endpoint |
| `booking-api-contract.md` | Booking flow deep spec: seats, holds, payments, IPN, state machine | Touching bookings/payments/seats |
| `api-endpoints.md` | Implemented-vs-planned endpoint table | Checking whether a route exists |
| `architecture.md` | Stack, layering, auth flows, background jobs, time/timezone convention | Cross-cutting changes |
| `database.md` | Prisma schema notes, enums, indexes, raw-SQL exceptions | Schema or query work |
| `env.md` | Environment variables | Adding config |
| `demo-runbook.md` | Local demo + DB backup/restore steps | Demos, seeding data, restores |
| `progress.md` | Implementation status log (snapshot at top, chronological log below) | Gauging what is done vs pending |

Frontend counterpart: `../../movie-ticket-booking-system-frontend/` — its `features/*/types.ts` mirrors these wire shapes; the FE `docs/` index covers the client side.
