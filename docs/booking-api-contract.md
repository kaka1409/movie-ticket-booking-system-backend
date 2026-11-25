# Booking Flow — API Contract

> **Status: IMPLEMENTED.** Scope: the booking flow — seat map, catalogs, seat holds, booking creation, payment intent (in-app QR) + provider webhook, booking detail.
> Tickets / transfer / modify / cancel / check-in are specified in [`api-contract.md`](api-contract.md) §7 (implemented); wishlist (§5), notifications (§10), and the realtime push layer (§11) are separate contracts.
> Source of truth for response shapes: frontend TypeScript types (`movie-ticket-booking-system-frontend/src/features/**`); the HTTP surface is mirrored in [`api-contract.md`](api-contract.md).

## Contents

- [1. Flow overview](#1-flow-overview)
- [2. Authentication modes](#2-authentication-modes)
- [3. Data model changes](#3-data-model-changes)
- [4. Endpoint reference](#4-endpoint-reference)
- [4A. Payment gateway](#4a-payment-gateway-intent--qr--webhook)
- [5. Concurrency, state machine, cleanup](#5-concurrency-state-machine-cleanup)
- [6. Error code catalog](#6-error-code-catalog)
- [7. Backend implementation checklist](#7-backend-implementation-checklist-order--all-done)
- [8. Frontend impact](#8-frontend-impact-for-the-fe-integration-pass)
- [9. Demo / operational notes](#9-demo--operational-notes)
- [10. Out of scope](#10-out-of-scope-separate-contracts)

---

## 1. Flow overview

```
cinema step          seats step               snack / credentials      payment step
    │                    │                          │                      │
    │  (existing live    │  GET /seats              │  GET /combos         │
    │   /showtimes/*)    │  GET /seat-holds (restore)│  GET /food-items     │  POST /bookings
    │                    │                          │  GET /food-categories│  POST /payments/:id/create  → QR in-app
    │                    │  PUT /seat-holds ──────► │                      │  GET /payments/:id/intent  (refresh)
    │                    │  (once, at the seats CTA)│                      │       │
    ▼                    ▼                          ▼                      ▼       ▼
      seat hold (Redis, TTL 600 s) ──► booking pending (payment window 10 min)
                                                     │
                                    provider IPN ────┴──── declined (retry while window open)
                                     (signed)  ▼                    ▼
                                       status paid          status stays pending
                                      (seats committed)     (retry / expires → released)
```

> The payment step normally **does not redirect**: the server returns a `qrPayload`, the app renders the QR, and the money is recognised by the provider webhook (`POST /payments/ipn/:provider`, §4.16). Redirect-based providers (VNPay, §4.18) are the exception — the intent carries `kind: "redirect"` and a `payUrl` the app follows instead. `POST /payments/:bookingId/pay` (§4.10) is the legacy simulation kept for old pages.

Principles:

- **Server-authoritative pricing.** The client sends ids and quantities; the server resolves every price from `SeatType.basePrice` / `Combo.price` / `FoodItem.price` and returns the breakdown. Client-computed totals are display-only.
- **Single source of seat availability.** The `SeatReservation` table (with `@@unique([showtimeId, seatId])`) is the only blocker against double-booking. `BookingSeat` stays a historical price snapshot and gets **no** new unique constraint (so cancelling never corrupts availability, while history keeps its seats).
- **Two-phase reserve, with Redis only as a fast rejection layer.** Soft phase = seat hold in Redis with a 600 s TTL (powers the 10-minute countdown). Hard phase = `POST /bookings` inserts committed `SeatReservation` rows in one transaction; that unique constraint — not Redis — is the arbiter. Redis is read _before_ the transaction to fail fast with a friendly `409` and released _after_ it, so a Redis outage never aborts a booking PostgreSQL already authorised (§5.3).
- **Envelope/conventions unchanged.** Success → `{ data }` (or `{ data, meta }`); error → `{ error: { code, message, details? } }` with HTTP status. Validation via class-validator DTOs. Swagger tags per module.

---

## 2. Authentication modes

| Mode                                     | Used by                                                                         | Mechanism                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **public**                               | `GET /seats`, catalogs                                                          | none                                                                                                                                                                                                                                                                                                                                |
| **required JWT**                         | `PUT/GET/DELETE /seat-holds`, `POST /bookings`, `POST /payments/:bookingId/pay` | `Authorization: Bearer <accessToken>` (existing `JwtAuthGuard`)                                                                                                                                                                                                                                                                     |
| **read auth (Bearer OR refresh cookie)** | `GET /bookings/:id`                                                             | New `ReadAuthGuard`: try the existing Bearer JWT strategy first; on failure fall back to the `refreshToken` cookie → look up the **DB row** (`revoked = false`, `expiresAt > now`) → `req.user`. Needed because the frontend keeps the access token in RAM only, so server components can forward cookies but never a Bearer token. |
| **optional identity**                    | `GET /seats`                                                                    | New `OptionalReadAuthGuard`: same as read auth but never rejects — the caller's own holds are excluded from `occupied` when identity is present, so a hard refresh can restore the selection.                                                                                                                                       |

Notes:

- The refresh token is a random 64-hex string stored in DB (not a JWT) — the cookie path is a DB lookup, not a signature check. `REFRESH_TOKEN_SECRET` remains unused.
- Auth is now deny-by-default: `GlobalAuthGuard` + `RolesGuard` are `APP_GUARD`s, per-route guards (`JwtAuthGuard`, `ReadAuthGuard`, `OptionalReadAuthGuard`) refine; ticket routes use `@Public() + ReadAuthGuard`.
- A stale/rotated cookie → 401 `UNAUTHORIZED`; the frontend already handles that (`redirectIfUnauthorized` / `UNAUTHORIZED_EVENT`).

---

## 3. Data model changes

### 3.1 Model: `SeatReservation`

```prisma
model SeatReservation {
  id         String   @id @default(uuid())
  showtimeId String
  seatId     String
  userId     String
  bookingId  String   // required — every row is a committed booking
  createdAt  DateTime @default(now())

  showtime Showtime @relation(...)
  seat     Seat     @relation(...)
  user     User     @relation(...)
  booking  Booking  @relation(...)

  @@unique([showtimeId, seatId]) // ← the double-booking guard
  @@index([userId, showtimeId])
  @@index([bookingId])
}
```

> **Design change vs the original draft of this contract.** The draft stored
> soft holds as rows here (`bookingId = null`, `expiresAt = now + 600`). They
> now live in **Redis** (§4.6), so every row this app writes is a committed
> reservation. `bookingId` is `NOT NULL` and the dead `expiresAt` column has
> been dropped.

Lifecycle of a row:

| State     | Predicate                                 | Meaning                                              |
| --------- | ----------------------------------------- | ---------------------------------------------------- |
| committed | _(every row — `bookingId` is `NOT NULL`)_ | seats locked to that booking until cancelled/expired |
| released  | row **deleted**                           | seat becomes free again immediately                  |

There is no "soft hold" or "stale" row state any more: holds are Redis keys
that expire on their own TTL.

### 3.2 Redis key model (holds)

```
key      seat:{showtimeId}:{seatId}
value    userId of the holder
TTL      600 s (SEAT_HOLD_TTL_SECONDS) — refreshed on every PUT /seat-holds
SCAN     seat:{showtimeId}:*     → every live hold of one showtime
```

One key per seat makes "a seat has at most one holder" a property Redis
enforces with `SET … NX`. Because the value is the owner id, `GET /seats` can
distinguish _your_ hold (shown as `idle` so you can keep it) from someone
else's (`occupied`), and `POST /bookings` can ignore its own seats when it
scans for blockers.

Implementation: `src/modules/seats/services/seat-holds.service.ts`. Cross-instance
atomicity comes from `SET NX` + rollback; callers inside one instance are
additionally serialised by `src/modules/seats/keyed-mutex.ts`.
`SCAN` is used everywhere — `KEYS` never is.

### 3.2 `Booking` + `Payment` additions

```prisma
model Booking {
  // existing: id, userId, showtimeId, status, totalPrice, checkedInAt, timestamps
  contactName  String?
  contactPhone String?
  contactEmail String?
  expiresAt    DateTime? // payment window deadline while status = "pending"
  // ...existing relations
}

model Payment {
  // existing: id, bookingId, method, amount, status, transactionRef
  reason String? // failure reason persisted for §4.10/§4.11 (payment_declined | insufficient_funds | network_error | expired_card)
}
```

### 3.3 Room seat config changes (rows I/J)

Rows `I` and `J` gain two more segments so the map matches the frontend mock (4 couple-pairs per row, seats 1–8):

```ts
{ rowLabel: 'I', seatTypeName: 'SweetBox', segments: [{start:1,end:2},{start:3,end:4},{start:5,end:6},{start:7,end:8}] },
{ rowLabel: 'J', seatTypeName: 'SweetBox', segments: [{start:1,end:2},{start:3,end:4},{start:5,end:6},{start:7,end:8}] },
```

`seat_types` unchanged: **SweetBox = 280 000 VND per seat** → one pair = 560 000 VND (2 individual seats).

**Pair rule (server-side, F6):** a SweetBox cell is one product — selecting any seat of a segment requires selecting the whole segment. Enforced by `SweetboxPolicy` (`seats/services/sweetbox-policy.ts`) at three points: `PUT /seat-holds`, `POST /bookings`, `PATCH /tickets/:id/modify` (seat change). A partial cell → `400 VALIDATION_ERROR` with the offending cell(s) in the message; the seat map only draws the cell, so the API is the authority.

### 3.4 Status vocabularies

Closed vocabularies are native PostgreSQL enums (`prisma/schema.prisma`); member names are the wire strings, so the JSON API and the DB read identically. Full list: [`database.md`](database.md) §4.

- **booking.status**: `pending | paid | expired | cancelled`
  - This contract only produces: `pending → paid`, `pending → expired`.
- **payment.status**: `pending | success | failed`; **payment.kind**: `booking | transfer | modification_topup | modification_refund` — `transfer` is the recipient's charge for an accepted ticket transfer (`api-contract.md` §7.4), and the two `modification_*` members are reserved and unused: a modification is same-price only (`api-contract.md` §7.2), so it writes no payment row
- **ticket.status**: `active | used | expired | cancelled | refunded` (check-in writes `used`; the minute sweep writes `expired`; refunds write `refunded` — `cancelled` is never written today); **transfer.status**: `pending | awaiting_payment | accepted | declined | cancelled | expired`
- **refund.status**: `pending | processing | succeeded | failed`
- Import the generated enums from `src/generated/prisma/client` — no hand-maintained unions.

### 3.5 New constants

| Constant                         | Value               | Notes                                                                                                                  |
| -------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `SEAT_HOLD_TTL_SECONDS`          | `600`               | returned as `holdTtlSeconds`; frontend shows a static 10:00 until the hold is created, then counts down to `expiresAt` |
| `BOOKING_PAYMENT_WINDOW_SECONDS` | `600`               | `Booking.expiresAt = now + 10 min`                                                                                     |
| `MAX_SEATS_PER_BOOKING`          | `8`                 | counted in **individual seats** (a sweetbox pair = 2)                                                                  |
| `PAYMENT_METHODS`                | —                   | retired: the display catalog is the `payment_method` table (`GET /payment-methods`, §4.5)                               |

---

## 4. Endpoint reference

> All paths are relative to `/api/v1`. All examples show the `data` payload (the wrapper is the global envelope).

### 4.1 `GET /seats?showtimeId=`

Seat map for one showtime.

- **Auth:** public, **optional identity** (§2) — the caller's own unexpired holds are returned as `idle` so the selection can be restored.
- **Query:** `showtimeId` (UUID, required → else `400 VALIDATION_ERROR`).
- **Errors:** `404 NOT_FOUND` (unknown showtime).

```ts
type SeatMapCellKind = 'standard' | 'vip' | 'sweetbox'; // FE maps "standard" → its legacy "available" key in one adapter
type SeatMapCellStatus = 'idle' | 'occupied';

interface SeatMapCell {
  id: string; // primary seat UUID (sweetbox: the pair's first seat)
  seatIds: string[]; // 1 id normally, 2 ids for a sweetbox pair — client echoes ALL of them back
  label: string; // "A1", "G10", sweetbox "I(1-2)" — exact FE getSeatLabel() format
  col: number; // seatNumber; for sweetbox = pair segmentStart (1|3|5|7)
  kind: SeatMapCellKind;
  status: SeatMapCellStatus;
  price: number; // VND, price of the WHOLE cell (sweetbox pair = sum of both seats)
  pairId?: string; // sweetbox only: `${rowLabel}-${segmentStart}-${segmentEnd}` e.g. "I-1-2"
}

interface SeatMapRow {
  label: string; // "A" … "J"
  segments: SeatMapCell[][]; // one inner array per RoomSeatConfig row (aisle grouping)
}

interface SeatMapResponse {
  showtimeId: string;
  rows: SeatMapRow[];
  seatPrices: { standard: number; vip: number; sweetbox: number }; // 90000 | 140000 | 280000
  maxSeatsPerBooking: number; // 8, individual seats
  holdTtlSeconds: number; // 600
}
```

Assembly rules (service layer):

1. Load `Room` of the showtime → `RoomSeatConfig` rows (ordered by `rowLabel`, `segmentStart`) + `Seat` rows of the room.
2. **Cell = one `RoomSeatConfig` segment.** Regular/VIP config `{1-5}` → segment of 5 single-seat cells; sweetbox config `{1-2}` → segment containing **one** pair cell whose `seatIds` are both seats. (The FE mock grouped sweetbox pairs 2-by-2 — purely cosmetic; the adapter may merge segments if pixel parity is wanted.)
3. **Label algorithm** — must equal FE `features/booking/utils.ts::getSeatLabel`:
   - sweetbox: find the segment containing `seatNumber` → `` `${rowLabel}(${segmentStart}-${segmentEnd})` ``
   - otherwise: `` `${rowLabel}${seatNumber}` ``
4. **`occupied`** = blocked by a committed `SeatReservation` row, or by a **live Redis hold belonging to someone else** (`seat:{showtimeId}:{seatId}` — holds of the authenticated caller are excluded so a hard refresh can restore the selection). Redis being unreachable skips only the hold layer: the map still renders from committed rows (§5.3).
5. Prices from `SeatType.basePrice`; cell price = sum of member seats.

---

### 4.2 `GET /combos`

- **Auth:** public. Optional `?lang=en|vn` (default `en`) — `name`/`description` resolve per locale with fallback to canonical English (api-contract §0 Localization).
- **Filtering: `is_active`** — only active rows reach the snack step; the admin can toggle a combo off (api-contract §12) without touching any booking history (`BookingCombo` rows keep the snapshot price).
- **Response:** matches FE `ComboItem[]`:

```ts
interface ComboItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image: string | null;
  tag: string | null;
}
```

### 4.3 `GET /food-items`

- **Auth:** public. Optional `?category=popcorn|drinks|candy`, optional `?lang=en|vn` (default `en`) — `name` resolves per locale.
- **Filtering: `is_active`** — same as combos §4.2: toggled-off items disappear from the snack step while history stays intact.
- **Response:** matches FE `FoodItem[]`:

```ts
interface FoodItem {
  id: string;
  name: string;
  category: string; // "popcorn" | "drinks" | "candy"
  price: number;
  image: string | null;
}
```

### 4.4 `GET /food-categories`

- **Auth:** public. Optional `?lang=en|vn` (default `en`).
- **Response:** `{ id: string; label: string }[]` — derived from distinct `FoodItem.category` **of active items**, ordered `popcorn, drinks, candy`; labels resolve per `lang` (`Popcorn`/`Drinks`/`Candy` in English). FE may still override labels with i18n keys by `id`.

### 4.5 `GET /payment-methods`

- **Auth:** public. Ordered read of the `payment_method` table (`docs/database.md` §7) — the display catalog is data, not a code constant, so order, labels and translations move without a deploy. Optional `?lang=en|vn` (default `en`); `name`/`description` come from the matching locale column with `pickLocaleText` fallback to English.
- **Response:**

```ts
interface PaymentMethodOption {
  id: 'vnpay' | 'momo' | 'simulated'; // PaymentMethod enum value
  name: string; // "Simulated Payment" | "MoMo E-Wallet" | "VNPAY"
  description: string; // "Demo flow — no real money moves" | "Fast & Secure" | "Bank Transfer"
  enabled: boolean; // row.is_active AND an adapter is sellable in this mode
}

// envelope
{
  data: PaymentMethodOption[];
  meta: { demo: boolean }; // simulated provider active → the app may show its demo controls
}
```

**Rows and order.** One row per method the API accepts (`id` is the enum, so a row can never name a method §4.12 would reject). Seed order: `simulated` (0), `momo` (1), `vnpay` (2) — the demo method leads because it is the only one sellable in demo mode. `sort_order`, `name_en`/`name_vi`, `description_en`/`description_vi` and `is_active` are operator-editable; the response order is `sort_order`, ties broken by id.

**`enabled` is computed, never stored.** `row.is_active && gatewayRegistry.isEnabled(id)`. The registry resolves per `PAYMENT_GATEWAY_MODE`:

| Mode        | `simulated` | `momo`                                             | `vnpay` |
| ----------- | ----------- | -------------------------------------------------- | ------- |
| `simulated` | ✅          | ❌ (never routes to the demo adapter)               | ❌      |
| `sandbox`   | ❌          | `MOMO_ENABLED=true` + partner code/access/secret key | ❌      |
| `live`      | ❌          | same, with the production host guard                | ❌      |

`vnpay` has no adapter yet, so it always ships `enabled: false`.

**`enabled: false` means "coming soon" — visible, not hidden.** The row stays in the payload so the app can render it disabled with a lock/badge; the selection is what must be blocked. Posting `method` while disabled still answers `503 SERVICE_UNAVAILABLE` on §4.12 (or `400` when the row is absent from the catalog) — the flag is enforced server-side too, never only in the UI.

**Demo mode sells exactly one method.** With `PAYMENT_GATEWAY_MODE=simulated` the catalog carries `simulated.enabled: true` and every other row `false`, so the app can preselect the single sellable method and still show MoMo/VNPay as coming soon.

`meta.demo: true` means the simulated provider serves charges, so the QR page may offer the §4.14 simulate controls. It is advisory only — `/simulate` still answers `403` when the switch is off, because it is the route that enforces it.

---

### 4.6 `PUT /seat-holds`

Create the caller's soft hold for a showtime (called by the FE once, when the user commits at the seats-step CTA; re-clicking that CTA re-holds the current selection).

- **Auth:** required JWT.
- **Request:**

```ts
interface UpsertSeatHoldsDto {
  showtimeId: string; // @IsUUID()
  seatIds: string[]; // @IsUUID(true), @ArrayNotEmpty, @ArrayMaxSize(MAX_SEATS_PER_BOOKING)
}
```

- **Semantics (Redis, set-replacement, serialised per showtime):**
  1. Validate the showtime and that every seat belongs to its room (`404`).
  2. Reject a partial SweetBox cell — one pair is one product (`400 VALIDATION_ERROR`, §3.3).
  3. Reject any seat that already has a committed `SeatReservation` row (`409 SEAT_TAKEN`) — the DB is authoritative here.
  4. Snapshot the showtime's live holds (`SCAN seat:{showtimeId}:*` + `MGET`); a seat owned by **someone else** → `409 SEAT_TAKEN`.
  5. Release the caller's own holds that are no longer selected (set-replacement).
  6. Claim every selected seat with `SET … EX 600 NX`. A `nil` reply means another instance raced between the snapshot and the claim: the owner is re-read, and if it really is someone else the seats this call already claimed are rolled back before answering `409 SEAT_TAKEN`.
  7. Seats the caller already owned are re-written without `NX`, which restarts their TTL at 600 s — re-clicking the seats CTA restarts the countdown by design.
- **Response `200`:**

```ts
interface SeatHoldResponse {
  seatIds: string[];
  expiresAt: string; // ISO-8601 — FE derives the countdown from this
  ttlSeconds: number; // 600
}
```

- **Errors:** `409 SEAT_TAKEN` (another user holds/owns at least one seat; `details` optionally lists `[{ code: "SEAT", message: "<label>" }]` — the FE recovers by re-fetching `GET /seats`), `400 VALIDATION_ERROR` (partial SweetBox cell), `404 NOT_FOUND` (showtime / seats), `401 UNAUTHORIZED`, `503 SERVICE_UNAVAILABLE` (Redis offline — no DB fallback, see §5.3).

### 4.7 `GET /seat-holds?showtimeId=`

- **Auth:** required JWT.
- **Response `200`** (empty hold, never 404 — simpler for restore):

```ts
interface CurrentSeatHoldResponse {
  seatIds: string[]; // [] when none / expired
  expiresAt: string | null; // null when none
}
```

Purpose: hard-refresh restore at the seats step (in combination with `GET /seats`, which marks the caller's own hold cells as `idle`).

- **Errors:** `401 UNAUTHORIZED`, `503 SERVICE_UNAVAILABLE` (Redis offline).

### 4.8 `DELETE /seat-holds?showtimeId=`

- **Auth:** required JWT. Deletes the caller's holds for that showtime (user backs out of the flow).
- **Response `200`:** `{ released: boolean }`.
- **Errors:** `401 UNAUTHORIZED`, `503 SERVICE_UNAVAILABLE` (Redis offline).

---

### 4.9 `POST /bookings`

Create the booking — converts seat reservations into committed seats and prices everything server-side.

- **Auth:** required JWT.
- **Request:**

```ts
interface CreateBookingDto {
  showtimeId: string; // @IsUUID()
  seatIds: string[]; // @IsUUID(true), @ArrayNotEmpty, @ArrayMaxSize(8)
  contact: {
    // @ValidateNested() + @Type(ContactDto)
    name: string; // @IsString @IsNotEmpty
    email: string; // @IsEmail
    phone: string; // @IsString @IsNotEmpty (format checked by FE Zod; backend may add @Matches)
  };
  combos?: { comboId: string; quantity: number }[]; // quantity 1..10
  foods?: { foodItemId: string; quantity: number }[]; // quantity 1..10
  paymentMethod: 'vnpay' | 'momo' | 'simulated'; // @IsEnum(PaymentMethod) — must also be sellable (§4.5)
}
```

- **Preflight (outside the transaction):** read the showtime's live Redis holds and reject seats held by **another user** (`409 SEAT_TAKEN`). Fast-fail only — when Redis is unreachable this step is logged and skipped, because the `SeatReservation` unique constraint inside the transaction is what actually guarantees correctness.
- **Transaction (single `prisma.$transaction`):**
  1. Replace the caller's **own pending booking for the same showtime** if present. The write is **conditional** (`updateMany ... where status = "pending"`): only the row that actually flips is expired and has its reservations deleted. If the old booking was paid in the race, the request fails with `409 INVALID_STATE` instead of deleting live reservations (a paid booking whose seats are freed would be double-sold and its ticket would be unusable at the gate).
  2. Validate: showtime exists (`404`); showtime start is still in the future (`409 INVALID_STATE`); every seat belongs to the showtime's room (`404`); `seatIds.length ≤ 8` (`400 VALIDATION_ERROR`); a SweetBox cell is taken whole or not at all (`400 VALIDATION_ERROR`, §3.4); no blocking committed reservation owned by **anyone else** (`409 SEAT_TAKEN`).
  3. Resolve prices: seats from `SeatType.basePrice`, snacks from catalog — **ignore any client total**.
  4. Insert `Booking { status: "pending", totalPrice, expiresAt: now + 600s, contact* }`, `BookingSeat` rows (with resolved price), `BookingCombo`/`BookingFood` rows, `Payment { status: "pending", method, amount: totalPrice }`.
  5. Insert `SeatReservation { bookingId, ... }` for the seats — the arbiter. Two concurrent bookings for one seat both reach here and the loser gets `P2002` → `409 SEAT_TAKEN`.
- **After commit (outside the transaction):** release the caller's Redis holds for the booked seats. Best-effort and logged on failure — a key left behind simply expires, and the seats stay blocked by the rows either way. Keeping Redis out of the transaction means an outage can neither abort nor roll back a booking PostgreSQL already authorised.
- **Response `201`:** full `BookingDetail` (§4.11) — the FE immediately has the authoritative breakdown.
- **Errors:** `409 SEAT_TAKEN`, `409 INVALID_STATE` (showtime past), `404 NOT_FOUND` (showtime/seat/combo/food), `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### 4.10 `POST /payments/:bookingId/pay` — legacy simulation

> Kept for the old status pages. New client code uses the intent flow (§4.12–§4.16): it opens a real charge, renders the QR in-app and settles through the provider webhook. This route stays a 50/50 server simulation with no provider involved.

Payment simulation (gateway integration later — contract shaped so a real VNPay/Momo redirect+callback replaces only this handler).

- **Auth:** required JWT + **ownership** (booking must belong to caller, else `404 NOT_FOUND` — never leak other users' bookings).
- **Request:** `{ method: "vnpay" | "momo" | "simulated" }` (`@IsEnum(PaymentMethod)`).
- **Validation:** every request re-reads the booking. `status = "paid"` → **idempotent replay** (`200`, same `transactionRef` as the settled payment — a double submit is not an error). `status` anything else → `409 INVALID_STATE`. `status = "pending"` but the showtime has already started → `409 INVALID_STATE` (selling stops at start, same rule as `POST /bookings`).
- **Payment window:** decided **in SQL** (`updateMany ... where status = "pending" and expiresAt > now`), never by comparing a DB timestamp to the Node clock — the two can disagree by the DB session offset. A refused settle (window closed, or another request settled first) rolls the attempt back and the service re-reads the booking: `paid` → replay, still `pending` → `409 BOOKING_EXPIRED`.
- **Simulation (server-side):** 50 % success. On failure, pick a reason uniformly from the FE's existing enum so i18n keys keep working:

```ts
type PaymentFailReason =
  'payment_declined' | 'insufficient_funds' | 'network_error' | 'expired_card';
```

- **Effects (one transaction, the DB decides):**
  1. `claimPendingPayment` — `updateMany` on the latest `pending` booking-kind payment row; only one request may write the outcome (a loser rolls back and retries once, then reports `409 INVALID_STATE` "another attempt is in progress").
  2. success → `settlePendingBooking`: `updateMany ... where id, status = "pending", expiresAt > now` → `{ status: "paid", expiresAt: null }`. `count === 0` → roll back (see the window rule above). The row is written as `Payment { status: "success", transactionRef }`, then the ticket is minted in the same transaction.
  3. failure → the attempt row becomes `Payment { status: "failed", reason }`; the booking stays `pending`, so a retry is allowed while the window is open (a retry appends a fresh `pending` row).
- **Response `200`:**

```ts
interface PayResult {
  status: 'success' | 'failed';
  transactionRef: string | null; // e.g. "PS-8F3KQ2ZP" — null on failure
  reason: PaymentFailReason | null;
}
```

### 4.11 `GET /bookings/:id`

Booking detail — powers both status pages (success/failed) and makes them survive a hard refresh.

- **Auth:** **read auth** (Bearer access token _or_ `refreshToken` cookie, §2) + ownership.
- **Path:** booking UUID (`404 NOT_FOUND` when missing or owned by someone else).
- **Response `200`:**

```ts
type BookingStatus = 'pending' | 'paid' | 'expired' | 'cancelled';

interface BookingDetail {
  id: string;
  status: BookingStatus;
  totalPrice: number;
  createdAt: string; // ISO, UTC instant
  expiresAt: string | null; // payment deadline while pending; null once paid
  transactionRef: string | null; // "#PS-…" footer + temporary QR payload
  payment: {
    method: 'vnpay' | 'momo' | 'simulated'; // PaymentMethod enum value; the app resolves name/image from GET /payment-methods
    status: 'pending' | 'success' | 'failed';
    reason: PaymentFailReason | null;
  } | null;
  showtime: {
    id: string;
    date: string; // "YYYY-MM-DD" cinema calendar day
    startTime: string; // "HH:mm" cinema wall clock (Asia/Ho_Chi_Minh) — same formatTime as GET /showtimes/:id
    endTime: string; // "HH:mm"  wall clock, not an instant: the client composes date + time
    format: string; // "2D" | "IMAX" | …
    movie: {
      id: string;
      title: string;
      slug: string;
      posterUrl: string | null;
      duration: number | null;
      ageRating: string | null;
    }; // parity with GET /movies/:slug
    cinema: { id: string; name: string; address: string };
    room: { id: string; name: string };
  };
  seats: { id: string; label: string; type: string; price: number }[];
  //  label/type built with the §4.1 algorithm; type ∈ "Standard" | "VIP" | "SweetBox"
  combos: { id: string; name: string; quantity: number; price: number }[];
  foods: { id: string; name: string; quantity: number; price: number }[];
  contact: { name: string; email: string; phone: string } | null;
}
```

---

## 4A. Payment gateway (intent → QR → webhook)

The app is the checkout: the server opens a charge, the client renders the QR itself (**no redirect**), and the money is only ever recognised by the provider's webhook. Every attempt is its own `payment` row, so history is auditable and a retry never overwrites an outcome.

```
POST /payments/:bookingId/create   → Payment { pending, transactionRef } + provider handle
        │                                   (app renders qrPayload)
        ▼
POST /payments/ipn/:provider  ← provider webhook (signed)
        │   verify signature → order lookup → amount guard
        ▼
  one transaction: capture (pending|expired → success) → settle booking + mint ticket
                                                     └─ refused? → refund row (outbox)
```

### 4.12 `POST /payments/:bookingId/create`

Opens an intent. The response carries the QR string the frontend renders; there is no redirect URL to follow.

- **Auth:** Bearer JWT + ownership (a foreign booking is `404`, never `403`). Optional `Idempotency-Key` (api-contract §0).
- **Request:** `{ method: "vnpay" | "momo" | "simulated" }` — `@IsEnum(PaymentMethod)` **and** sellable per §4.5.
- **Decisions, in this order:**
  1. booking `paid` → replay the settled attempt (a double click is not a new charge);
  2. booking not `pending` → `409 INVALID_STATE`;
  3. showtime already started → `409 INVALID_STATE` (selling stops at start, same rule as §4.9);
  4. window closed — decided **in SQL** (`expiresAt > now`) → `409 BOOKING_EXPIRED`;
  5. a **live intent for the same method** exists → replayed as-is.
- **Write sequence (the order is the design):**
  1. transaction: expire every other pending attempt of this booking, then insert the new `Payment` row with our `transactionRef`, a `providerRequestId` and `expiresAt` = the booking deadline;
  2. provider call **outside** the transaction — an HTTP round trip must never hold a row lock; it receives the stored `requestId`, so a retried create is the same charge on the provider side;
  3. attach the handle (`qrPayload` / `payUrl` / `deeplink` / provider expiry) with a conditional `updateMany` on `status = "pending"`, so an attempt that expired meanwhile is not resurrected. No handle ⇒ the attempt is expired and the call answers `502 SERVICE_UNAVAILABLE`.
- **Race:** the partial unique index `payment_one_pending_intent_per_booking` refuses a second live intent. The loser's `P2002` is caught and the winner's intent is replayed — the same outcome the `Idempotency-Key` header would give, for clients that send no header.
- **Method unavailable** (no adapter in the current mode) → `503 SERVICE_UNAVAILABLE`.
- **Response `200`:**

```ts
type PaymentStatus = 'pending' | 'success' | 'failed' | 'expired';

interface PaymentIntent {
  paymentId: string;
  bookingId: string;
  method: 'momo' | 'vnpay' | 'simulated';
  status: PaymentStatus;
  amount: number;
  reason: PaymentFailReason | null; // why the provider refused, when failed
  transactionRef: string | null; // our order id ("PS-…"), echoed back by the provider
  kind: 'qr' | 'redirect' | null; // null = no handle attached yet
  qrPayload: string | null; // the string the app renders as a QR
  deeplink: string | null;
  payUrl: string | null;
  expiresAt: string | null; // provider-side expiry, ISO instant
}
```

`kind` is **derived** from which handle was returned, so a settled or unattached attempt never advertises a QR that does not exist.

### 4.13 `GET /payments/:bookingId/intent`

Read-only view for the QR page: survives a hard refresh, never mints a charge. Returns the **live** attempt, else the newest one (same `PaymentIntent` shape). Owner-only (`404` otherwise).

### 4.14 `POST /payments/:bookingId/simulate` — demo only

The app plays the provider. It builds a **signed** webhook payload for the open intent and pushes it through the real handler of §4.16 — the settle path is not faked, only the sender is.

- **Auth:** Bearer JWT + ownership. **Demo mode only:** outside `PAYMENT_GATEWAY_MODE=simulated` the route answers `403 FORBIDDEN`.
- **Request:** `{ outcome: "success" | "failure" | "cancelled" }` — an explicit choice, never a coin flip, so a demo can show every branch on demand.
- **Precondition:** the booking must have an open intent (`transactionRef` present and `expiresAt > now`), else `409 INVALID_STATE` — a settled attempt has nothing left to answer.
- **Response `200`:** `PaymentOutcome` (§4.16) with `intent` attached. The frontend reads `settlement` + `intent.status`, then navigates to the ticket or the failure page.

### 4.15 `POST /payments/:bookingId/sync`

Reconciliation for the case the webhook never arrives (lost callback, restart, provider retry storm). The provider API answer is trusted the same way a signed body is, because the call is authenticated outbound with our credentials.

- **Auth:** Bearer JWT + ownership. **Body:** none.
- **Guard:** only an attempt that can still change outcome is polled — `status ∈ {pending, expired}`, no `ipnReceivedAt` yet, and a `transactionRef`. Otherwise the current state is returned without a network call.
- **Provider answer:** success → the §4.16 capture path (same settle/refund decision); failure → the attempt turns `failed`; **no answer** (the demo provider has no hosted state) → `no_change`, the attempt stays `pending`.
- **Response `200`:** `PaymentOutcome` + `intent`.

### 4.16 `POST|GET /payments/ipn/:provider` — provider webhook

- **Auth:** none (public route); the **signature is the credential**. `@SkipThrottle()` because a provider retry storm is legitimate traffic. MoMo POSTs a JSON body and is acked `204` with **no** `{ data }` envelope; **VNPay GETs with query-string params and requires HTTP 200 plus its own ack body `{"RspCode":"00","Message":"Confirm Success"}`** — an envelope or a 204 would read as a failed ack and make VNPay retry a payment we already settled.
- **Decision order:** resolve the provider (unknown/unconfigured → `404`) → verify the signature (`400 INVALID_SIGNATURE`, nothing read) → look up the attempt by `transactionRef` (`404` when it is not ours) → amount guard (`400 PAYMENT_AMOUNT_MISMATCH`, never settle a wrong amount) → apply the outcome.
- **Capture and settle share one transaction.** A `success` attempt is therefore never left without a decision — no later reader has to guess whether the charge paid for the booking or must be refunded:

| Situation                                                                                     | Attempt                         | Booking                                     | Side effect                                                                      |
| --------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------- |
| normal payment                                                                                | `pending \| expired → success`  | `pending → paid`                            | ticket minted in the same transaction                                            |
| replayed webhook                                                                              | already `success`               | unchanged                                   | ack only — never a second settle                                                 |
| **late success** (window closed / order not payable)                                          | `pending \| expired → success`  | stays `expired` (the sweep owns that write) | `Refund { pending, payment_after_expiry }` = the outbox the refund worker drains |
| **duplicate charge** (a twin attempt already paid)                                            | `pending \| expired → success`  | already `paid`                              | `Refund { pending, duplicate_payment }`                                          |
| provider declined / cancelled                                                                 | `pending → failed` (+ `reason`) | stays `pending`                             | a retry is allowed while the window is open                                      |
| provider says "not decided yet" (`1000`/`8000`/`9000`, or a code the adapter cannot classify) | unchanged                       | unchanged                                   | ack `204` only — never record a decline for money that may still be captured     |
| decline after the attempt closed                                                              | unchanged                       | unchanged                                   | ack only — `failed` is terminal, `expired` stays expired                         |

- `failed` is **terminal**: a success webhook never resurrects a declined attempt (that is a provider bug, not a settle we should honour). Only `pending` and `expired` can turn into money-in.
- **`pending` is not a state of its own.** The adapter maps a provider code to `success | failure | pending`; `pending` means "no decision to apply" (the user has not paid yet, or the code is unknown). The attempt keeps whatever status it already had and the `204` still acknowledges receipt, so the provider stops retrying; a later callback — or `/sync` — decides.
- **Money is never dropped:** every captured charge either mints a ticket or writes a refund row, in the transaction that captured it. `settlement` in the demo response is an action log — the state itself lives in `intent.status` and `bookingStatus`.
- **Response:** `204` (empty). Errors: `400 INVALID_SIGNATURE`, `400 PAYMENT_AMOUNT_MISMATCH`, `404` unknown order/provider.

```ts
type PaymentSettlement =
  | 'settled' // this call settled the booking and minted the ticket
  | 'declined' // this call marked the attempt failed
  | 'late_success' // money captured after the window closed → refund queued
  | 'duplicate_charge' // a twin attempt already paid → this charge refunded
  | 'no_change'; // already decided, or nothing to apply

interface PaymentOutcome {
  settlement: PaymentSettlement;
  paymentId: string;
  refundId: string | null;
  ticketId: string | null;
  bookingStatus: BookingStatus;
}
```

`/simulate` and `/sync` return `PaymentOutcome & { intent: PaymentIntent }`.

### 4.17 Provider adapter — MoMo AIOv2 (implemented, switched off)

The adapter exists and is covered by unit tests plus a stub-server E2E (create → signed IPN → settle; tampered signature → `400`; `9000` → `204` with no state change; `/sync` settle). It ships **disabled** because there are no sandbox credentials yet (partner portal `403`, IP allowlist required), so the default deployment stays on `simulated`.

- **Mode:** `PAYMENT_GATEWAY_MODE=simulated|sandbox|live`. `simulated` needs no account; `sandbox`/`live` **fail boot** unless `MOMO_PARTNER_CODE`, `MOMO_ACCESS_KEY` and `MOMO_SECRET_KEY` are set.
- **Two switches, two questions.** Credentials decide whether the adapter is **reachable**; `MOMO_ENABLED` decides whether the method may be **sold**. `GET /payment-methods` (§4.5), `POST /payments/:bookingId/create` (§4.12) follow both, while `POST /payments/ipn/momo` (§4.16) and `/sync` (§4.15) resolve the adapter from the credentials alone — switching a method off never orphans a charge that is already open.
- **Signature templates are per endpoint** (`utils/momo-signature.util.ts`, one immutable field list each): `create`, `createResponse`, `ipn`, `query`, `refund`. `accessKey` is signed but never sent in the body; `partnerName`/`storeId`/`lang`/`autoCapture` are sent but never signed; empty optional fields (`extraData`, `description`) still emit `key=`. Verification is a constant-time compare.
- **Create** — `POST {MOMO_API_BASE_URL}/v2/gateway/api/create` with `requestType=captureWallet` (default), `autoCapture=true`, `extraData=""`. The **response signature is verified** before anything is stored, so a swapped `payUrl`/`qrCodeUrl`/`deeplink` cannot become the QR the app renders; missing/invalid signature or a foreign `partnerCode` ⇒ `502 SERVICE_UNAVAILABLE`.
- **The handle is data, not a redirect:** `qrPayload = qrCodeUrl ?? payUrl` (both encode into a QR; the return type is still `kind: "qr"`), `payUrl` keeps the wallet link and `deeplink` the app deep link.
- **Amounts:** MoMo accepts 1 000 – 20 000 000 VND per charge. Outside that range the create answers `502` rather than pretending the cart is invalid.
- **resultCode → outcome** (one table for webhook and query):

| `resultCode`           | Outcome                                           | Stored `PaymentFailReason` |
| ---------------------- | ------------------------------------------------- | -------------------------- |
| `0`                    | success                                           | —                          |
| `1001`                 | failure                                           | `insufficient_funds`       |
| `1002`, `1005`, `1006` | failure                                           | `payment_declined`         |
| `1003`, `1017`         | failure                                           | `user_cancelled`           |
| `1004`                 | failure                                           | `expired_card`             |
| `1007`                 | failure                                           | `network_error`            |
| `1000`, `8000`, `9000` | **pending** (ack, write nothing)                  | —                          |
| anything else          | **pending** + `ERROR` log (never guess a decline) | —                          |

- **Webhook body:** `partnerCode`, `orderId`, `requestId`, `amount`, `transId`, `resultCode`, `message`, `orderInfo`, `orderType`, `payType`, `extraData`, `responseTime`, `signature` — all required; `partnerCode` must be ours; `transId` (a provider long) is stored as a string.
- **`queryStatus`** — `POST /v2/gateway/api/query` keyed by our `transactionRef`; answers `null` when MoMo is unreachable or the state is intermediate, so `/sync` reports `no_change` instead of writing a decline it cannot justify.
- **`refund`** — `POST /v2/gateway/api/refund`, signed over the `refund` template. A business refusal is a **value** (`{ succeeded: false, failureReason }`, retrying it would never help); a transport failure throws so the refund worker (§P6) retries.

| Env                                                         | Default                        | Meaning                                                              |
| ----------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------- |
| `MOMO_API_BASE_URL`                                         | `https://test-payment.momo.vn` | sandbox host; `live` must use `https://payment.momo.vn` (boot guard) |
| `MOMO_PARTNER_CODE` / `MOMO_ACCESS_KEY` / `MOMO_SECRET_KEY` | —                              | credentials; required in `sandbox`/`live`                            |
| `MOMO_ENABLED`                                              | `false`                        | sales switch (see above)                                             |
| `MOMO_PARTNER_NAME` / `MOMO_STORE_ID`                       | `PrimeSeat` / `PrimeSeatStore` | display metadata, not signed                                         |
| `MOMO_REQUEST_TYPE`                                         | `captureWallet`                | one-step; returns `qrCodeUrl` + `deeplink` + `payUrl`                |
| `MOMO_HTTP_TIMEOUT_MS`                                      | `10000`                        | per-call timeout (1 s – 60 s)                                        |

### 4.18 Provider adapter — VNPay (implemented, switched off)

Redirect-based, the opposite shape of MoMo: `createPayment` builds the signed `vpcpay.html` URL (`kind: "redirect"`) and the client is sent to VNPay's hosted page — there is no provider API call at create time and no QR payload.

- **Signature (pay URL, return URL, IPN — one scheme):** take every `vnp_*` param except `vnp_SecureHash`/`vnp_SecureHashType`, sort alphabetically by key, URL-encode values (`encodeURIComponent`, `%20` → `+`), join `key=value` with `&`, then HMAC-SHA512 with `VNPAY_HASH_SECRET` as the key → lowercase hex in `vnp_SecureHash`. `utils/vnpay-signature.util.ts`.
- **Pay URL params:** `vnp_Version=2.1.0`, `vnp_Command=pay`, `vnp_TmnCode`, `vnp_Amount` (**VND × 100**), `vnp_CurrCode=VND`, `vnp_TxnRef`, `vnp_OrderInfo` (sanitised: unaccented, ≤255), `vnp_OrderType=other`, `vnp_Locale=vn`, `vnp_ReturnUrl`, `vnp_IpnUrl`, `vnp_IpAddr`, `vnp_CreateDate`/`vnp_ExpireDate` (`yyyyMMddHHmmss` **GMT+7** — `utils/vnpay-time.util.ts`), `vnp_SecureHashType=HMACSHA512`.
- **`vnp_TxnRef` is hex-encoded.** VNPay documents the field as alphanumeric-only but our refs are `PS-XXXXXXXX` (base64url suffix — dashes/underscores). The gateway hex-encodes on create and decodes on IPN, so the echo still resolves to the same `transactionRef`; the encoding is reversible and stays under the 100-char limit.
- **IPN is a GET** (§4.16): `verifyIpn` recomputes the checksum over the received query params, requires `vnp_SecureHashType=HMACSHA512`, checks `vnp_TmnCode` against our merchant code, then maps `vnp_ResponseCode`/`vnp_TransactionStatus` — success needs **both** `00`; `07` (debited but fraud-flagged) and unknown codes stay `pending`; documented refusals map to `PaymentFailReason` (`24`/`11` → `user_cancelled`, `51` → `insufficient_funds`, `75` → `network_error`, … — `utils/vnpay-result-code.util.ts`).
- **`queryStatus`/`refund` are honest stubs.** Both merchant-webapi commands (`querydr`/`refund`, pipe-delimited checksum — a *different* scheme) require `vnp_TransactionDate`, the original payment's `vnp_CreateDate`, which the `orderId`-only contract cannot recover. `queryStatus` answers `null` ("no conclusive result") and `refund` answers a business failure rather than send a request VNPay is guaranteed to reject. Wiring them for real needs the create-date persisted on the payment attempt first.
- **Two switches, same as MoMo:** `VNPAY_TMN_CODE` + `VNPAY_HASH_SECRET` make the adapter reachable (webhooks/reconcile still resolve it); `VNPAY_ENABLED=true` makes the method sellable, and only outside demo mode.

| Env                              | Default                                              | Meaning                                                  |
| -------------------------------- | ---------------------------------------------------- | -------------------------------------------------------- |
| `VNPAY_API_BASE_URL`             | `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html` | hosted pay page; `live` must not point at the sandbox host (boot guard) |
| `VNPAY_TMN_CODE`                 | —                                                    | merchant terminal code                                   |
| `VNPAY_HASH_SECRET`              | —                                                    | checksum secret                                          |
| `VNPAY_ENABLED`                  | `false`                                              | sales switch (see above)                                 |
| `VNPAY_HTTP_TIMEOUT_MS`          | `10000`                                              | per-call timeout (1 s – 60 s), reserved for webapi calls |

---

## 5. Concurrency, state machine, cleanup

### 5.1 Why `SeatReservation` (and not a unique on `BookingSeat`)

- `BookingSeat` is a **history** record (price snapshot) — cancelled/expired bookings must keep their seats for display, but those seats must become bookable again. A unique on `(seatId, showtimeId)` there would keep blocking them; deleting rows would destroy history.
- `SeatReservation` rows are **deleted** on release, so `@@unique([showtimeId, seatId])` always reflects live availability, and the check happens inside the creating transaction — the DB is the arbiter, no read-then-write race survives.
- `BookingSeat` therefore gains **no** new constraint (supersedes the older `AGENTS.md` note; this document wins).

### 5.2 State machine

```
                 PUT /seat-holds                 POST /bookings
  (none) ───────────────────────► soft hold ─────────────────────► booking pending ──pay ok──► paid
                                     │                                  │  ▲
                    TTL 600s elapsed │                                  │  └──pay fail (retry, window open)
                    or DELETE        │                                  │
                                     ▼                                  ▼ expiresAt (10 min) elapsed
                                   (deleted) ◄────── released ──── booking expired
                                                          (reservations deleted)
```

`paid` is terminal and **single-settle**: `expiresAt` is cleared on the way in, a second pay replays the settled result, and the sweep can never move a paid booking to `expired` (its flip is conditional on `status = "pending"`).

### 5.3 Redis dependency, cleanup, and availability

**Soft holds need Redis, full stop.** There is no database fallback, so when Redis is down:

| Route                            | Behaviour                                                                                                                                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT`/`GET`/`DELETE /seat-holds` | **`503 SERVICE_UNAVAILABLE`** (`error.code = "SERVICE_UNAVAILABLE"`), immediately — commands are issued with `enableOfflineQueue: false`, so nothing queues behind a dead socket                  |
| `GET /seats`                     | still **200**; falls back to committed `SeatReservation` rows only (a held seat can look `idle`). Nobody can exploit that, because claiming it would require `PUT /seat-holds`, which answers 503 |
| `POST /bookings`                 | still works: the Redis preflight is skipped with a warning and the unique constraint carries the guarantee                                                                                        |
| catalog / cache routes           | still work; the response cache degrades to plain PostgreSQL reads                                                                                                                                 |

The app **boots** without Redis (`retryStrategy` keeps reconnecting in the background); only the hold endpoints refuse. Start it with:

```bash
pnpm infra:start         # docker-compose.dev.yml — redis:7-alpine on :9001 (and Postgres on :9000)
```

**Cleanup.** Redis keys expire on their own TTL — there is no soft-hold row to sweep. The cron `BookingsService.expireOverduePendingBookings` (`* * * * *`) closes pending bookings past `expiresAt` → `expired`, their still-`pending` payments → `expired`, and deletes their `SeatReservation` rows (seats free again). Each candidate is closed in **its own transaction** and the flip is conditional (`where status = "pending"`), so the cleanup can only touch rows it actually expired — a booking paid in the same tick keeps its payment row and its reservations. Lazy replacement of the caller's own pending booking inside `POST /bookings` remains as a safety net when the cron lags. Only the row that actually flipped notifies its owner (`booking_expired` → CTA `Book again` on `/movies/:slug`).

`TicketsService.sendShowtimeReminders` (`* * * * *`) is the other ticket-side sweep: one `showtime_reminder` per ticket, `SHOWTIME_REMINDER_LEAD_HOURS = 12` before its showtime. `ticket.reminder_sent_at` is claimed with a conditional `updateMany` **before** publishing, so it is at-most-once even across instances; a ticket bought inside the window, an already-started showtime, a non-`active` ticket and a ticket with an open transfer are skipped. A reschedule after the reminder fired does not produce a second reminder — the user gets `ticket_modified` instead.

### 5.4 Concurrency outcomes

| Scenario                                                                  | Result                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two users hold the same seat                                              | first `PUT /seat-holds` wins (`SET NX`); second → `409 SEAT_TAKEN`                                                                                                                                                                          |
| Two instances claim the same seat in the same millisecond                 | one `SET NX` returns `nil`; the loser re-reads the owner, rolls back its own claims → `409 SEAT_TAKEN`                                                                                                                                      |
| Hold expires, user still on payment step                                  | the Redis key vanishes with its TTL; user's `POST /bookings` may still succeed if seats are free — otherwise `409 SEAT_TAKEN`; `POST /payments` after window → `409 BOOKING_EXPIRED`                                                        |
| User A holds, user B tries to book directly                               | `POST /bookings` preflight sees A's unexpired hold → `409 SEAT_TAKEN`; if the preflight is skipped (Redis down), the unique constraint returns `409 SEAT_TAKEN`                                                                             |
| Two users book the same seat concurrently                                 | both pass the checks; one `SeatReservation` insert hits `@@unique([showtimeId, seatId])` → `P2002` → `409 SEAT_TAKEN`                                                                                                                       |
| Same user double-submits `POST /bookings`                                 | own pending booking for the showtime is replaced **conditionally** → replacement, never a stuck double state. If the previous one was paid in the race, `409 INVALID_STATE` and nothing is deleted                                          |
| Sweep (cron) and `POST /payments` hit the same booking in the same minute | the DB decides: whoever flips `status` first wins. Paid → the sweep's conditional flip matches 0 rows and it leaves the payment + reservations alone; expired → the settle matches 0 rows and the pay request answers `409 BOOKING_EXPIRED` |
| Same user double-submits `POST /payments`                                 | the settle is single-shot: one request settles and mints one ticket, the other replays the settled result (`200`, same `transactionRef`) — never a `409 CONFLICT` from the ticket unique                                                    |
| Two different users hold/pick one SweetBox cell                           | a partial cell is rejected at hold **and** at booking (`400 VALIDATION_ERROR`), so the cell is only ever blocked by a full pair                                                                                                             |
| Hard refresh mid-flow                                                     | `GET /seat-holds` + `GET /seats` restore selection & countdown; `GET /bookings/:id` restores the payment/status steps                                                                                                                       |

---

## 6. Error code catalog

Additions to `src/common/constants/error-codes.ts`:

| Code                  | HTTP | Thrown when                                                                   |
| --------------------- | ---- | ----------------------------------------------------------------------------- |
| `SEAT_TAKEN`          | 409  | hold conflict, or booking-create seat conflict                                |
| `BOOKING_EXPIRED`     | 409  | pay attempt after the payment window / booking already expired                |
| `INVALID_STATE`       | 409  | e.g. paying a booking that is not `pending`; showtime already started         |
| `VALIDATION_ERROR`    | 400  | DTO validation (exists)                                                       |
| `NOT_FOUND`           | 404  | unknown resource **or** foreign booking on ownership checks                   |
| `UNAUTHORIZED`        | 401  | missing/invalid credentials (exists)                                          |
| `FORBIDDEN`           | 403  | reserved for future role checks (exists)                                      |
| `SERVICE_UNAVAILABLE` | 503  | Redis unreachable — seat-hold endpoints only (§5.3); no DB fallback by design |

**Prerequisite fixes in existing code (all three applied):**

1. `http-exception.filter.ts` maps **every 409 → `EMAIL_EXISTS`** — replace with `AppException` carrying an explicit code (the class already exists in `src/common/response/error.response.ts` but is never thrown); keep `EMAIL_EXISTS` only where auth register throws it.
2. Map Prisma errors that currently escape the filter: `P2002 → 409`, `P2025 → 404` (booking writes hit unique constraints by design).
3. `ValidationPipe` stays as-is; note `@ValidateNested() + @Type()` is required for the nested `contact` DTO.

---

## 7. Backend implementation checklist (order) — all done ✅

1. **Migrations + regenerate** — `SeatReservation` model, `Booking` contact/`expiresAt`, `Payment.reason`, room-seat-config segments for rows I/J → `pnpm prisma migrate dev --name booking_flow` → `pnpm prisma generate`.
2. **Prerequisite fixes** — §6 filter/error-code work (`AppException`, 409 codes, P2002/P2025).
3. **Auth guards** — `ReadAuthGuard`, `OptionalReadAuthGuard` under `src/common/guards/`.
4. **Catalog modules** (independent, public): `combo` (§4.2), `food` (§4.3–4.4), `payments` `GET /payment-methods` (§4.5 — reads the `payment_method` table).
5. **Seats module** — `GET /seats` assembly + label algorithm (§4.1).
6. **Bookings module** — seat-hold endpoints (§4.6–4.8), `POST /bookings` transaction (§4.9), `GET /bookings/:id` (§4.11), cleanup cron (§5.3).
7. **Payments module** — intent flow (§4.12–4.17: `create` / `intent` / `simulate` / `sync` / `ipn`); the legacy `POST /payments/:bookingId/pay` (§4.10) is kept only for old clients.
8. **Swagger** — `@ApiTags` for the new endpoints; register DTOs.

File layout follows the existing module pattern (`*.module.ts` / `*.controller.ts` / `*.service.ts` / `dto/`) and the dependency order already documented in `AGENTS.md` (Seats → Combo → Food → Bookings → Payments).

---

## 8. Frontend impact (for the FE integration pass)

1. **`features/booking/api.ts`** — replace mocks with `apiFetch` queries: `getSeatRows`→`GET /seats`, `getCombos`, `getFoodItems`, `getFoodCategories`; **new** `getPaymentMethods()` reads the server catalog (§4.5) — the FE keeps no method list of its own, only optional brand art per id; `getCountdownSeconds`/`getMaxSeatsPerBooking`/`getSeatPrices` collapse into the seat-map response.
2. **Adapter at the page boundary** — API `kind: standard|vip|sweetbox` → FE legacy `Seat.kind` (`standard → "available"`), `seatPrices` keys, and regroup sweetbox segments if pixel parity with the old mock is wanted.
3. **`SelectedSeat`** gains `seatIds: string[]` (pair = 2 ids); cell `price` is already the pair total; **`maxSeats` is validated in individual seats** — `SeatSelectionContext.handleToggle` must count `seatIds.length` per cell (pair = 2), not cells.
4. **Hold wiring** — the hold is created **once**, at the seats-step CTA: `PUT /seat-holds` → adopt `expiresAt` as the countdown deadline → advance to the snack step (picking seats writes nothing to the server). On expiry the local selection clears and the map re-syncs; on `409 SEAT_TAKEN` the FE refetches `GET /seats`, keeps the still-idle cells selected and stays on the step.
5. **Restore** — on seats-step mount: `GET /seat-holds` + mark returned labels selected (own cells arrive as `idle`).
6. **`features/booking/action.ts` (new, `"use server"`)** — `createBookingAction` → `POST /bookings`; `createPaymentIntentAction` / `simulatePaymentAction` / `syncPaymentAction` → the intent flow (§4.12–§4.15). The pre-intent `payBookingAction` was deleted: the booking step hands off to the QR page, which owns the attempt, and routing follows the intent's outcome instead of a `sleep(2000)+random` simulation.
7. **Status pages** — URL param `transactionId` → `bookingId` (UUID); server-side `GET /bookings/:id` with `await getRequestCookie()` (read auth, §2) + `redirectIfUnauthorized`; renders full detail after hard refresh; `payment.method` id → display name/image via the payment-methods catalog; QR/footer use `transactionRef`.
8. **Movie resolver unification** — credentials/payment read the `BookingMovie` snapshot adopted at the cinema step (the booking flow's only `GET /movies/:slug`, guarded by `RequireDraft`); status pages fetch it only when `?bookingId=` is absent.
9. **Snack zeroing bug** — `SnackSelectionContext` early-returns when all quantities hit 0 and never clears parent snacks; must clear before live orders (stale snacks would be sent to `POST /bookings`).

---

## 9. Demo / operational notes

- **Data is managed via SQL** — full pg_dump backup at `prisma/sql/backup.sql`; seed scripts were removed (2026-10-05).
- **Redis must be running** for the seats step — `pnpm infra:start` (see §5.3). Verify with `GET /health`, which reports a separate `redis` indicator alongside `database`.
- **Showtimes are date-frozen** — `GET /showtimes/dates` filters `date >= today`, so before a demo either restore `backup.sql` or shift showtime dates forward, otherwise the cinema step shows no dates and every showtime reads `isAvailable: false`.
- After schema changes: `pnpm prisma migrate dev` **and** `pnpm prisma generate` (client output lives in `src/generated/prisma`).
- `GET /formats` / `GET /age-ratings` are seeded lookups (`2D`/`IMAX`/`4DX`, `P`/`PG-13`/`R`/`NC-17`); `/showtimes` resolves `format` from its `format_id` FK and still returns it as a string.
- Payment simulation randomness is server-side; for deterministic e2e runs later, gate it behind an env flag (e.g. `PAYMENT_SIMULATION_MODE=random|success`) — not part of this contract's required surface.

---

## 10. Out of scope (separate contracts)

Ticket routes are implemented and specified in [`api-contract.md`](api-contract.md) §7; wishlist (§5) and notifications (§10–§11) are live too. Still out of scope: admin CRUD and **VNPay** (no adapter). Check-in is live inside `tickets/` (`POST /admin/tickets/check-in`, ADMIN-only — api-contract §7). The MoMo adapter is implemented (§4.17) but ships with `MOMO_ENABLED=false` until credentials and the provider IP allowlist exist; the legacy random simulation (§4.10) stays only as the pre-intent route.
