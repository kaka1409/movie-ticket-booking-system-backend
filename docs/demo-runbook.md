# Demo Runbook

Get the full stack running with demo data, and walk a reviewer through the system. Companion docs: [`api-contract.md`](api-contract.md) (HTTP surface), [`database.md`](database.md) (schema/restore), [`architecture.md`](architecture.md) (internals), [`booking-api-contract.md`](booking-api-contract.md) (booking flow).

## 1. Prerequisites

- **Node 20+** with **pnpm**; **PostgreSQL 16+** running locally (dev was done on 18.6) with a `psql` client of the **same major version** as pg_dump (18) for data restore; **Docker** for the local Redis (or point `REDIS_HOST` at any Redis 7).
- Free ports: **5432** (PostgreSQL), **6379** (Redis), **8080** (backend), **3000** (frontend).
- Two sibling repos: `Development/movie-ticket-booking-system-backend` (this repo) and `Development/movie-ticket-booking-system-frontend`.

## 2. First-time setup

```powershell
# backend (this repo)
pnpm install

# local Redis — seat holds and the response cache need it (fail-fast 503 without it)
docker compose up -d

# create .env.local from .env.example — values actually used in dev:
#   DATABASE_URL="postgresql://postgres:<password>@localhost:5432/primeseat?schema=public"
#   JWT_SECRET=<any random string>
#   REFRESH_TOKEN_SECRET=<any random string>
#   JWT_EXPIRES_IN=7d
#   REFRESH_TOKEN_EXPIRES_IN=30d
#   PORT=8080
#   REDIS_HOST=localhost  REDIS_PORT=6379  REDIS_PASSWORD=  REDIS_DB=0

pnpm prisma generate
```

Create the database once (pgAdmin Query Tool or `psql`):

```sql
CREATE DATABASE primeseat;
```

Then **restore demo data** (§3). `pnpm prisma migrate deploy` alone gives an empty schema with no catalog/showtimes — not demoable.

## 3. Restore demo data

`prisma/sql/backup.sql` is a full `pg_dump` in **plain SQL** (pg_dump 18.6): `CREATE TABLE` for the whole schema plus `_prisma_migrations`, then `COPY` data — schema, Prisma migration history and demo data in one file. See [`database.md`](database.md) for table inventory and restore order.

> ⚠ The dump contains psql meta-commands (`\restrict` / `\unrestrict`) near the top. **Load it with `psql`** — pgAdmin Query Tool will fail on them.

```powershell
# 1) empty the schema first (pgAdmin Query Tool is fine for this):
#      DROP SCHEMA public CASCADE;
#      CREATE SCHEMA public;
# 2) load schema + data:
psql -U postgres -d primeseat -f prisma\sql\backup.sql
# 3) confirm migration history matches (expect "No pending migrations"):
pnpm prisma migrate deploy
```

Expected counts (snapshot 2026-10-05):

```sql
SELECT count(*) FROM showtime;   -- 445  (window 2026-10-06 → 2026-10-12)
SELECT count(*) FROM seat;       -- 2880 (all rooms)
SELECT count(*) FROM "user";     -- 17   (demo + smoke-test accounts)
SELECT count(*) FROM booking;    -- 1    (leftover from testing)
```

## 4. Run

```powershell
# terminal 1 — backend (this repo)
pnpm run start:dev                 # http://localhost:8080  · Swagger: /docs

# terminal 2 — frontend (sibling folder)
cd ..\movie-ticket-booking-system-frontend
pnpm install
pnpm dev                           # http://localhost:3000
```

Health check: `curl.exe http://localhost:8080/api/v1/genres` → `{"data":[…]}`, then `curl.exe http://localhost:8080/api/v1/health` → `200` with `database` + `redis` both `up`.

## 5. Demo accounts

| Email | Password | Role |
|---|---|---|
| `admin@primseat.com` | `password123` | ADMIN |
| `user1@example.com` | `password123` | USER |
| `user2@example.com` | `password123` | USER |

(The `user` table also contains smoke-test leftovers such as `test@example.com` / `reviewer01@primseat.dev` — use the three above for demos.)

## 6. Demo walkthrough

### A. Frontend — live against the API today

1. `/` → `/movies`: catalog, search and filters (genre, format, length, release window) — `GET /movies`.
2. `/movies/[slug]`: synopsis, cast, reviews list + filter tabs — `GET /movies/:slug`, `GET /reviews`.
3. `/login` with `user1@example.com` → session survives a hard refresh (access token in RAM, refresh-token rotation via HttpOnly cookie), logout clears it.
4. `/profile/edit`: change fullname → `PATCH /user`, navbar updates.

### B. Booking flow — backend (Swagger, `http://localhost:8080/docs`)

> The booking flow and tickets listing are live in the FE — the walkthrough below mirrors what the UI calls, and stays useful when you want raw payloads.

1. `POST /auth/login` with a demo account → copy `accessToken` → click **Authorize** and paste it (Bearer mode works for every step below).
2. `GET /movies?page=1&limit=1` → take `data[0].slug`.
3. `GET /showtimes/dates?movieSlug=<slug>` → pick a `date`, then `GET /showtimes?movieSlug=<slug>&date=YYYY-MM-DD` → take a showtime `id`.
4. `GET /seats?showtimeId=<id>` → pick free `seatId`s (max **8** per booking).
5. `PUT /seat-holds` `{ "showtimeId": "...", "seatIds": ["...", "..."] }` → `200` with `ttlSeconds: 600` (soft hold; the FE sends it once, when you press the seats-step CTA — picking seats makes no request).
6. `POST /bookings` `{ showtimeId, seatIds, contact: { name, email, phone }, paymentMethod: "vnpay" }` → `201` full `BookingDetail`: `status: "pending"`, `expiresAt` = now + 600 s, **server-priced** `totalPrice`.
7. `POST /payments/:bookingId/pay` `{ "method": "vnpay" }` → simulation is **~50 % success**: a `failed` result (with `reason`) is expected — retry while the booking is still `pending` → eventually `status: "success"`, `transactionRef: "PS-…"`.
8. `GET /bookings/:id` → `status: "paid"` (read auth: Bearer **or** `refreshToken` cookie) — this is what the FE status pages call.

Re-runnable verification: the smoke-test script from the booking batch (47 checks covering holds, pricing, ownership 404s, `SEAT_TAKEN`, payment fail→retry, guards).

### C. Not demoable yet (be honest in the demo)

- `cast` / `refunds` modules — empty placeholders; the ticket-cancel refund path (`POST /tickets/:id/cancel`) is live.
- `format` / `age-rating` filter options — those tables are empty.
- Notifications — REST inbox + Socket.IO push are live and the FE renders them; real-time only fires on real activity (there is no SQL seed), so the demo needs a live payment/transfer to show a toast.

### D. Gate check-in (ADMIN)

1. Bootstrap an admin — `POST /auth/register` only creates `USER`, so promote a demo account directly:
   ```sql
   UPDATE "user" SET role = 'ADMIN' WHERE email = 'admin@primseat.com';
   ```
2. Log in as that account and copy `accessToken`.
3. Buy a ticket for a showtime that is **running right now** (`showtimeStart ≤ now ≤ showtimeEnd`). Check-in is rejected outside that window (`CHECKIN_NOT_OPEN` / `TICKET_EXPIRED`).
4. Open the ticket detail as the owner and copy the QR content (`qrCode`, or `ticketId.qrToken.signature`). The payload only exists for a **usable** ticket: a used/expired/refunded ticket (or one whose QR an open transfer revoked) returns `qrToken: null` / no `qrCode`, and the UI shows "QR Unavailable" instead of a dead code. Then post it to the gate:
   ```bash
   curl -X POST http://localhost:8080/api/v1/tickets/check-in \
     -H "Authorization: Bearer <admin accessToken>" \
     -H "Content-Type: application/json" \
     -d "{\"payload\":\"<ticketId>.<qrToken>.<signature>\"}"
   ```
   → `201` with the staff payload (`ownerName`, movie, room, seats, `usedAt`).
5. Scan the same payload again → `409 TICKET_ALREADY_USED` (the winner of a concurrent scan race gets the same answer). A non-admin token → `403`, no token → `401`, a tampered payload → `400 INVALID_QR`.

> The expiry sweep runs every minute and flips `active → expired` after the showtime ends — that is why a past ticket shows **Expired** rather than a still-scannable QR.

## 7. Data pitfalls

- **Showtime window ends 2026-10-12.** After that `GET /showtimes/dates` returns `[]` and the booking walkthrough stops. Shift the window forward (repeat to push further):
  ```sql
  UPDATE showtime SET date = date + 7;
  ```
- `format` and `age_rating` are seeded lookups (`showtime.format_id` / `movie.age_rating_id` FKs) → `GET /formats` / `GET /age-ratings` return `2D`/`IMAX`/`4DX` and `P`/`PG-13`/`R`/`NC-17`; the `format` / `ageRating` fields are populated.
- Timers: seat hold **600 s**, payment window **600 s**, max **8 seats**. If a demo runs slow, the hold/booking expires — re-hold and re-book (creation is last-write-wins by design).
- A background sweep runs **every minute**: stale `pending` bookings → `expired`, their payments → `failed`, their seats freed; also `active` tickets whose showtime ended → `expired` (so a past ticket stops being scannable). Seat **holds** are not part of it — each hold is a Redis key that expires on its own after 600 s. Expect it, don't fight it.
- Payment simulation is random **50/50** — demo the failure path first, then the success path.

## 8. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `P1001` / connection refused | PostgreSQL not running, or `DATABASE_URL` points at the wrong db (must be `primeseat`) |
| `503 SERVICE_UNAVAILABLE` on `/seat-holds`, or `/health` reports `redis: down` | Redis not running → `docker compose up -d` in this repo |
| `401 UNAUTHORIZED` after long idle | access token (7 d) expired and refresh cookie gone → re-login |
| Empty showtimes picker / dates | window passed → shift SQL in §7 |
| `EADDRINUSE` | port 8080/3000 already in use |
| Stale Prisma client (`P2021`, unknown field) | `pnpm prisma generate` |
| pgAdmin errors on `\restrict` | dump must be loaded with `psql` (§3) |

## 9. Reset demo data

Repeat §3 (drop schema → `psql` restore → `migrate deploy`). Note `pnpm prisma migrate reset` now rebuilds an **empty** schema (seeds were removed in favour of this backup) — always follow it with the §3 restore.

---

**Maintenance rule:** update this runbook when ports, demo accounts, TTLs or the data window change — and keep §6 honest about FE mock status as contract §8 items land.
