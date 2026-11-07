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
pnpm infra:start        # docker-compose.dev.yml: Postgres :9000 + Redis :9001

# create .env.local from .env.example — values actually used in dev:
#   DATABASE_URL="postgresql://postgres:<password>@localhost:5432/primeseat?schema=public"   # native PG; :9000 for the dev container
#   JWT_SECRET=<any random string>
#   REFRESH_TOKEN_SECRET=<any random string>
#   JWT_EXPIRES_IN=7d
#   REFRESH_TOKEN_EXPIRES_IN=30d
#   TICKET_QR_SECRET=<32+ random chars>      # required — signs the check-in QR payload
#   PAYMENT_GATEWAY_MODE=simulated          # demo mode: `simulated` is the only sellable method
#   PORT=8080
#   REDIS_HOST=localhost  REDIS_PORT=9001  REDIS_PASSWORD=  REDIS_DB=0   # :9001 for the dev container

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
# 3) apply the migrations newer than the dump (payment gateway/intent,
#    idempotency, payment_method catalog, movie_cast.sort_order,
#    user.status, review.deleted_at, food/combo is_active):
pnpm prisma migrate deploy
```

Expected counts (dump snapshot 2026-10-21):

```sql
SELECT count(*) FROM showtime;   -- 750  (window 2026-10-21 → 2026-10-27)
SELECT count(*) FROM seat;       -- 2880 (all rooms)
SELECT count(*) FROM "user";     -- 18   (demo + smoke-test accounts)
SELECT count(*) FROM booking;    -- 0
SELECT count(*) FROM payment_method; -- 3  (simulated / momo / vnpay, created by the migration)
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
5. Booking → checkout: `/movies` → `/booking/[slug]/cinema` → seats → snacks → credentials → **payment**. The payment step shows the three catalog rows in server order; in demo mode only **Simulated Payment** is selectable (MoMo/VNPay are visible with a "Coming soon" badge). Confirm creates the booking and lands on `/booking/[slug]/payment/qr`, which opens the intent, shows the QR, and (demo mode) offers **Simulate success** → `/status/success` with a paid receipt and a ticket.

### B. Booking flow — backend (Swagger, `http://localhost:8080/docs`)

> The booking flow and tickets listing are live in the FE — the walkthrough below mirrors what the UI calls, and stays useful when you want raw payloads.

1. `POST /auth/login` with a demo account → copy `accessToken` → click **Authorize** and paste it (Bearer mode works for every step below).
2. `GET /movies?page=1&limit=1` → take `data[0].slug`.
3. `GET /showtimes/dates?movieSlug=<slug>` → pick a `date`, then `GET /showtimes?movieSlug=<slug>&date=YYYY-MM-DD` → take a showtime `id`.
4. `GET /seats?showtimeId=<id>` → pick free `seatId`s (max **8** per booking).
5. `PUT /seat-holds` `{ "showtimeId": "...", "seatIds": ["...", "..."] }` → `200` with `ttlSeconds: 600` (soft hold; the FE sends it once, when you press the seats-step CTA — picking seats makes no request).
6. `GET /payment-methods` → `{ data: [...], meta: { demo: true } }`. The catalog comes from the `payment_method` table (order, EN/VN labels) and `enabled` is computed per request: in `PAYMENT_GATEWAY_MODE=simulated` only `simulated` is sellable, while `momo`/`vnpay` stay listed with `enabled: false` (the app renders those as "coming soon" — it never hides a row).
7. `POST /bookings` `{ showtimeId, seatIds, contact: { name, email, phone }, paymentMethod: "simulated" }` → `201` full `BookingDetail`: `status: "pending"`, `expiresAt` = now + 600 s, **server-priced** `totalPrice`. Optional `Idempotency-Key: <uuid>` header — a retry with the same key replays the same booking instead of creating a second one.
8. `POST /payments/:bookingId/create` (optional `Idempotency-Key`) → `201` intent with `kind: "qr"`, `payUrl`/`qrPayload`, `expiresAt` — the app renders the QR itself; one row per attempt, so a retry can never overwrite a settled outcome.
9. `POST /payments/:bookingId/simulate` `{ "outcome": "success" }` → the server mints a **signed MoMo-shaped IPN** for that intent and runs the real webhook path: `settled`, booking → `paid`, one ticket per seat. `{ "outcome": "failure" }` is terminal (`failed`, reason set — retrying means a new intent); `no_change` means there was nothing open to settle.
10. `GET /bookings/:id` → `status: "paid"`, `payment.method: "simulated"`, `paidAt`/`transactionRef` set — this is what the FE success page reads.
11. (reconciliation) `POST /payments/:bookingId/sync` polls the provider for an intent whose webhook was lost. The `simulated` adapter has no remote state, so it answers `no_change`; with MoMo enabled it returns the provider's status and settles the same way the webhook would.

Re-runnable verification: the smoke-test script from the booking batch (47 checks covering holds, pricing, ownership 404s, `SEAT_TAKEN`, payment failure → new intent, guards).

### C. Not demoable yet (be honest in the demo)

- **Refund execution** — `POST /tickets/:id/cancel` (and a charge that lands after the booking window) writes a `Refund { status: pending }` row: it is an **outbox**. No provider refund API is called yet and there is no refund IPN; the ticket itself does flip to `refunded`, so the user-facing flow is complete.
- **Real providers** — VNPay has no adapter (always `enabled: false`). The MoMo AIOv2 adapter is implemented but ships with `MOMO_ENABLED=false` (no sandbox credentials / provider IP allowlist), so the catalog lists it as "coming soon" and the demo never moves real money.
- Notifications — REST inbox + Socket.IO push are live and the FE renders them; real-time only fires on real activity (there is no SQL seed), so the demo needs a live payment/transfer to show a toast.

### D. Gate check-in (ADMIN)

1. Bootstrap an admin — `POST /auth/register` only creates `USER`, so promote a demo account directly:
   ```sql
   UPDATE "user" SET role = 'ADMIN' WHERE email = 'admin@primseat.com';
   ```
2. Log in as that account and copy `accessToken`.
3. Buy a ticket for a showtime that is **running right now** (`showtimeStart ≤ now ≤ showtimeEnd`) — same steps as §6B, but pick a showtime in the current hour. Check-in is rejected outside that window (`CHECKIN_NOT_OPEN` / `TICKET_EXPIRED`).
4. Open the ticket detail as the owner and copy the QR content (`qrCode`, or `ticketId.qrToken.signature`). The payload only exists for a **usable** ticket: a used/expired/refunded ticket (or one whose QR an open transfer revoked) returns `qrToken: null` / no `qrCode`, and the UI shows "QR Unavailable" instead of a dead code. Then post it to the gate:
   ```bash
   curl -X POST http://localhost:8080/api/v1/admin/tickets/check-in \
     -H "Authorization: Bearer <admin accessToken>" \
     -H "Content-Type: application/json" \
     -d "{\"payload\":\"<ticketId>.<qrToken>.<signature>\"}"
   ```
   → `201` with the staff payload (`ownerName`, movie, room, seats, `usedAt`).
5. Scan the same payload again → `409 TICKET_ALREADY_USED` (the winner of a concurrent scan race gets the same answer). A non-admin token → `403`, no token → `401`, a tampered payload → `400 INVALID_QR`.

> The expiry sweep runs every minute and flips `active → expired` after the showtime ends — that is why a past ticket shows **Expired** rather than a still-scannable QR.

### E. Admin CRUD (Swagger, `http://localhost:8080/docs`)

CRUD-first: every verb below lives in the domain's normal controller (Bearer JWT + `ADMIN`). Because demo mode sells only `simulated`, never toggle that method off if you still want the app walkthrough to work (§6A/6B rely on it).

1. Catalogs (`GET /admin/genres` / `/admin/formats` / `/admin/age-ratings`) → rows with `movieCount`/`showtimeCount`. `PATCH /admin/genres/:id { "isActive": false }` hides it from `GET /genres` (movie filters); `DELETE` a referenced one → `409 IN_USE`. Create a throwaway genre with `POST /admin/genres { "name": "Demo", "nameVi": "Demo" }`, then DELETE it — no movie points at the fresh row.
2. Venue: `GET /admin/cinemas` → rooms with showtime/seat counts. Create a room in any cinema (`POST /admin/rooms { "cinemaId": "...", "name": "Screen 9" }`), then draw its seats: `POST /admin/rooms/:id/seat-layout` with rows like `[{"rowLabel":"A","segments":[{"start":1,"end":10,"seatTypeId":"<standard uuid>"}]}]` (seat-type ids from `SELECT * FROM seat_type`). Once a showtime exists in the room, both are frozen: `409 ROOM_IN_USE`.
3. Movies: `GET /admin/movies`, `POST /admin/movies` → slug comes back in the response — follow with `GET /movies/:slug`, then `PATCH`/`DELETE /admin/movies/:slug` (`MOVIE_IN_USE` while showtimes exist). `POST /admin/movies/:slug/cast` links an actor by name (reused if known; `sort_order` = billing order). `GET /admin/cast` browses the shared actor catalog — `PATCH /admin/cast/:id` renames/re-photos it everywhere at once, `DELETE` refuses `409 IN_USE` while linked.
4. Snacks: `GET /admin/food-items` / `GET /admin/combos` → `bookingCount` per row. Create with `POST /admin/combos`, toggle `{ "isActive": false }` on a used row — it disappears from `GET /combos` but `DELETE` refuses `409 IN_USE` while history points at it.
5. Users: `GET /admin/users?search=user1` → `bookingCount` per account. `PATCH /admin/users/:id/status { "status": "banned" }` on `user2@example.com` — their live session dies (refresh tokens revoked) and the next login answers `403 ACCOUNT_BANNED`; `{ "status": "active" }` restores it. `PATCH /admin/users/:id/role { "role": "ADMIN" }` on yourself → `403 SELF_ROLE_CHANGE`; demoting the last ADMIN → `409`.
6. Reviews moderation: as `user1`, POST a review; as `admin` DELETE `/reviews/:id` → soft delete (row keeps `deleted_at`). `GET /admin/reviews/deleted` lists it; `PATCH /admin/reviews/:id/restore` puts it back.
7. Payment methods: `GET /admin/payment-methods` shows the raw catalog + which adapters the env enables; `PATCH /admin/payment-methods/momo { "nameVi": "MoMo" }` reorders nothing but updates every public read after cache invalidation — verify with `GET /payment-methods?lang=vn`.

## 7. Data pitfalls

- **Showtime window in the dump ends 2026-10-27.** Once it passes, `GET /showtimes/dates` returns `[]` and the booking walkthrough stops. Shift the window forward (repeat to push further):
  ```sql
  UPDATE showtime SET date = date + 7;
  ```
- `format` and `age_rating` are seeded lookups (`showtime.format_id` / `movie.age_rating_id` FKs) → `GET /formats` / `GET /age-ratings` return `2D`/`IMAX`/`4DX` and `P`/`PG-13`/`R`/`NC-17`; the `format` / `ageRating` fields are populated.
- Timers: seat hold **600 s**, payment window **600 s**, max **8 seats**. If a demo runs slow, the hold/booking expires — re-hold and re-book (creation is last-write-wins by design).
- A background sweep runs **every minute**: stale `pending` bookings → `expired`, their payments → `failed`, their seats freed; also `active` tickets whose showtime ended → `expired` (so a past ticket stops being scannable). Seat **holds** are not part of it — each hold is a Redis key that expires on its own after 600 s. Expect it, don't fight it.
- Payment in the app is **deterministic**: the QR page opens an intent and `/simulate` is what decides success or failure. Only the pre-intent **legacy** `POST /payments/:bookingId/pay` still randomises ~50/50 — the app never calls it, so don't demo with it.

## 8. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `P1001` / connection refused | PostgreSQL not running, or `DATABASE_URL` points at the wrong db (must be `primeseat`) |
| `503 SERVICE_UNAVAILABLE` on `/seat-holds`, or `/health` reports `redis: down` | Redis not running → `pnpm infra:start` in this repo |
| `401 UNAUTHORIZED` after long idle | access token (7 d) expired and refresh cookie gone → re-login |
| Empty showtimes picker / dates | window passed → shift SQL in §7 |
| `EADDRINUSE` | port 8080/3000 already in use |
| Stale Prisma client (`P2021`, unknown field) | `pnpm prisma generate` |
| pgAdmin errors on `\restrict` | dump must be loaded with `psql` (§3) |

## 9. Reset demo data

Repeat §3 (drop schema → `psql` restore → `migrate deploy`). Note `pnpm prisma migrate reset` now rebuilds an **empty** schema (seeds were removed in favour of this backup) — always follow it with the §3 restore.

---

**Maintenance rule:** update this runbook when ports, demo accounts, TTLs or the data window change — and keep §6 honest about FE mock status as contract §8 items land.
