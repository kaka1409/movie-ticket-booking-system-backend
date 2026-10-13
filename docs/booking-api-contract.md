# Booking Flow â€” API Contract

> **Status: IMPLEMENTED.** Scope: the booking flow only (seat map, catalogs, seat holds, booking creation, payment simulation, booking detail).
> Tickets / transfer / modify / cancel / check-in / wishlist / notifications are separate contracts (see `AGENTS.md` planned endpoints).
> Source of truth for response shapes: frontend TypeScript types (`movie-ticket-booking-system-frontend/src/features/**`); the HTTP surface is mirrored in [`api-contract.md`](api-contract.md).

---

## 1. Flow overview

```
cinema step          seats step               snack / credentials      payment step
    â”‚                    â”‚                          â”‚                      â”‚
    â”‚  (existing live    â”‚  GET /seats              â”‚  GET /combos         â”‚
    â”‚   /showtimes/*)    â”‚  GET /seat-holds (restore)â”‚  GET /food-items     â”‚  POST /bookings
    â”‚                    â”‚                          â”‚  GET /food-categoriesâ”‚  POST /payments/:id/pay
    â”‚                    â”‚  PUT /seat-holds â”€â”€â”€â”€â”€â”€â–º â”‚                      â”‚  GET /bookings/:id (refresh)
    â”‚                    â”‚  (once, at the seats CTA)â”‚                      â”‚       â”‚
    â–¼                    â–¼                          â–¼                      â–¼       â–¼
      seat hold (Redis, TTL 600 s) â”€â”€â–º booking pending (payment window 10 min)
                                                     â”‚
                                      pay success â”€â”€â”€â”´â”€â”€â”€ pay fail (retry while window open)
                                             â–¼                    â–¼
                                       status paid          status stays pending
                                      (seats committed)     (retry / expires â†’ released)
```

Principles:

- **Server-authoritative pricing.** The client sends ids and quantities; the server resolves every price from `SeatType.basePrice` / `Combo.price` / `FoodItem.price` and returns the breakdown. Client-computed totals are display-only.
- **Single source of seat availability.** The `SeatReservation` table (with `@@unique([showtimeId, seatId])`) is the only blocker against double-booking. `BookingSeat` stays a historical price snapshot and gets **no** new unique constraint (so cancelling never corrupts availability, while history keeps its seats).
- **Two-phase reserve, with Redis only as a fast rejection layer.** Soft phase = seat hold in Redis with a 600 s TTL (powers the 10-minute countdown). Hard phase = `POST /bookings` inserts committed `SeatReservation` rows in one transaction; that unique constraint â€” not Redis â€” is the arbiter. Redis is read *before* the transaction to fail fast with a friendly `409` and released *after* it, so a Redis outage never aborts a booking PostgreSQL already authorised (Â§5.3).
- **Envelope/conventions unchanged.** Success â†’ `{ data }` (or `{ data, meta }`); error â†’ `{ error: { code, message, details? } }` with HTTP status. Validation via class-validator DTOs. Swagger tags per module.

---

## 2. Authentication modes

| Mode | Used by | Mechanism |
|---|---|---|
| **public** | `GET /seats`, catalogs | none |
| **required JWT** | `PUT/GET/DELETE /seat-holds`, `POST /bookings`, `POST /payments/:bookingId/pay` | `Authorization: Bearer <accessToken>` (existing `JwtAuthGuard`) |
| **read auth (Bearer OR refresh cookie)** | `GET /bookings/:id` | New `ReadAuthGuard`: try the existing Bearer JWT strategy first; on failure fall back to the `refreshToken` cookie â†’ look up the **DB row** (`revoked = false`, `expiresAt > now`) â†’ `req.user`. Needed because the frontend keeps the access token in RAM only, so server components can forward cookies but never a Bearer token. |
| **optional identity** | `GET /seats` | New `OptionalReadAuthGuard`: same as read auth but never rejects â€” the caller's own holds are excluded from `occupied` when identity is present, so a hard refresh can restore the selection. |

Notes:

- The refresh token is a random 64-hex string stored in DB (not a JWT) â€” the cookie path is a DB lookup, not a signature check. `REFRESH_TOKEN_SECRET` remains unused.
- All new JWT routes must add `@UseGuards(JwtAuthGuard)` + `@ApiBearerAuth('JWT-auth')` (no global guard exists yet â€” `AGENTS.md` Step 4 `[now]` item).
- A stale/rotated cookie â†’ 401 `UNAUTHORIZED`; the frontend already handles that (`redirectIfUnauthorized` / `UNAUTHORIZED_EVENT`).

---

## 3. Data model changes

### 3.1 Model: `SeatReservation`

```prisma
model SeatReservation {
  id         String    @id @default(uuid())
  showtimeId String
  seatId     String
  userId     String
  bookingId  String?   // set on every row this app writes (committed booking)
  expiresAt  DateTime? // kept for schema compatibility; soft holds moved to Redis
  createdAt  DateTime  @default(now())

  showtime Showtime @relation(...)
  seat     Seat     @relation(...)
  user     User     @relation(...)
  booking  Booking? @relation(...)

  @@unique([showtimeId, seatId]) // â† the double-booking guard
  @@index([userId, showtimeId])
  @@index([expiresAt])
}
```

> **Design change vs the original draft of this contract.** The draft stored
> soft holds as rows here (`bookingId = null`, `expiresAt = now + 600`). They
> now live in **Redis** (Â§4.6), so every row this app writes is a committed
> reservation with `bookingId` set, and `expiresAt` is always `null`.
> `expiresAt` and the `bookingId`-null branch are retained rather than dropped
> so no migration with zero behaviour change is needed.

Lifecycle of a row:

| State | Predicate | Meaning |
|---|---|---|
| committed | `bookingId â‰  null` | seats locked to that booking until cancelled/expired |
| released | row **deleted** | seat becomes free again immediately |

There is no "soft hold" or "stale" row state any more: holds are Redis keys
that expire on their own TTL.

### 3.2 Redis key model (holds)

```
key      seat:{showtimeId}:{seatId}
value    userId of the holder
TTL      600 s (SEAT_HOLD_TTL_SECONDS) â€” refreshed on every PUT /seat-holds
SCAN     seat:{showtimeId}:*     â†’ every live hold of one showtime
```

One key per seat makes "a seat has at most one holder" a property Redis
enforces with `SET â€¦ NX`. Because the value is the owner id, `GET /seats` can
distinguish *your* hold (shown as `idle` so you can keep it) from someone
else's (`occupied`), and `POST /bookings` can ignore its own seats when it
scans for blockers.

Implementation: `src/modules/seats/seat-holds.service.ts`. Cross-instance
atomicity comes from `SET NX` + rollback; callers inside one instance are
additionally serialised by `src/modules/seats/keyed-mutex.ts`.
`SCAN` is used everywhere â€” `KEYS` never is.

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
  reason String? // failure reason persisted for Â§4.10/Â§4.11 (payment_declined | insufficient_funds | network_error | expired_card)
}
```

### 3.3 Room seat config changes (rows I/J)

Rows `I` and `J` gain two more segments so the map matches the frontend mock (4 couple-pairs per row, seats 1â€“8):

```ts
{ rowLabel: 'I', seatTypeName: 'SweetBox', segments: [{start:1,end:2},{start:3,end:4},{start:5,end:6},{start:7,end:8}] },
{ rowLabel: 'J', seatTypeName: 'SweetBox', segments: [{start:1,end:2},{start:3,end:4},{start:5,end:6},{start:7,end:8}] },
```

`seat_types` unchanged: **SweetBox = 280 000 VND per seat** â†’ one pair = 560 000 VND (2 individual seats).

### 3.4 Status vocabularies (from `prisma/schema.sql`)

- **booking.status**: `pending | paid | confirmed | used | expired | transferred | cancelled | refunded`
  - This contract only produces: `pending â†’ paid`, `pending â†’ expired`.
- **payment.status**: `pending | success | failed`
- Statuses stay plain strings in Prisma; add a shared TS constant union in code (`src/modules/bookings/booking-status.constants.ts` or similar), matching the frontend unions.

### 3.5 New constants

| Constant | Value | Notes |
|---|---|---|
| `SEAT_HOLD_TTL_SECONDS` | `600` | returned as `holdTtlSeconds`; frontend shows a static 10:00 until the hold is created, then counts down to `expiresAt` |
| `BOOKING_PAYMENT_WINDOW_SECONDS` | `600` | `Booking.expiresAt = now + 10 min` |
| `MAX_SEATS_PER_BOOKING` | `8` | counted in **individual seats** (a sweetbox pair = 2) |
| `PAYMENT_METHODS` | `["vnpay", "momo"]` | static catalog, see Â§4.5 |

---

## 4. Endpoint reference

> All paths are relative to `/api/v1`. All examples show the `data` payload (the wrapper is the global envelope).

### 4.1 `GET /seats?showtimeId=`

Seat map for one showtime.

- **Auth:** public, **optional identity** (Â§2) â€” the caller's own unexpired holds are returned as `idle` so the selection can be restored.
- **Query:** `showtimeId` (UUID, required â†’ else `400 VALIDATION_ERROR`).
- **Errors:** `404 NOT_FOUND` (unknown showtime).

```ts
type SeatMapCellKind = "standard" | "vip" | "sweetbox"; // FE maps "standard" â†’ its legacy "available" key in one adapter
type SeatMapCellStatus = "idle" | "occupied";

interface SeatMapCell {
  id: string;          // primary seat UUID (sweetbox: the pair's first seat)
  seatIds: string[];   // 1 id normally, 2 ids for a sweetbox pair â€” client echoes ALL of them back
  label: string;       // "A1", "G10", sweetbox "I(1-2)" â€” exact FE getSeatLabel() format
  col: number;         // seatNumber; for sweetbox = pair segmentStart (1|3|5|7)
  kind: SeatMapCellKind;
  status: SeatMapCellStatus;
  price: number;       // VND, price of the WHOLE cell (sweetbox pair = sum of both seats)
  pairId?: string;     // sweetbox only: `${rowLabel}-${segmentStart}-${segmentEnd}` e.g. "I-1-2"
}

interface SeatMapRow {
  label: string;             // "A" â€¦ "J"
  segments: SeatMapCell[][]; // one inner array per RoomSeatConfig row (aisle grouping)
}

interface SeatMapResponse {
  showtimeId: string;
  rows: SeatMapRow[];
  seatPrices: { standard: number; vip: number; sweetbox: number }; // 90000 | 140000 | 280000
  maxSeatsPerBooking: number;  // 8, individual seats
  holdTtlSeconds: number;      // 600
}
```

Assembly rules (service layer):

1. Load `Room` of the showtime â†’ `RoomSeatConfig` rows (ordered by `rowLabel`, `segmentStart`) + `Seat` rows of the room.
2. **Cell = one `RoomSeatConfig` segment.** Regular/VIP config `{1-5}` â†’ segment of 5 single-seat cells; sweetbox config `{1-2}` â†’ segment containing **one** pair cell whose `seatIds` are both seats. (The FE mock grouped sweetbox pairs 2-by-2 â€” purely cosmetic; the adapter may merge segments if pixel parity is wanted.)
3. **Label algorithm** â€” must equal FE `features/booking/utils.ts::getSeatLabel`:
   - sweetbox: find the segment containing `seatNumber` â†’ `` `${rowLabel}(${segmentStart}-${segmentEnd})` ``
   - otherwise: `` `${rowLabel}${seatNumber}` ``
4. **`occupied`** = blocked by a committed `SeatReservation` row, or by a **live Redis hold belonging to someone else** (`seat:{showtimeId}:{seatId}` â€” holds of the authenticated caller are excluded so a hard refresh can restore the selection). Redis being unreachable skips only the hold layer: the map still renders from committed rows (Â§5.3).
5. Prices from `SeatType.basePrice`; cell price = sum of member seats.

---

### 4.2 `GET /combos`

- **Auth:** public. Optional `?lang=en|vn` (default `en`) — `name`/`description` resolve per locale with fallback to canonical English (api-contract §0 Localization).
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
- **Response:** `{ id: string; label: string }[]` — derived from distinct `FoodItem.category`, ordered `popcorn, drinks, candy`; labels resolve per `lang` (`Popcorn`/`Drinks`/`Candy` in English). FE may still override labels with i18n keys by `id`.

### 4.5 `GET /payment-methods`

- **Auth:** public. Static service constant (no table). Optional `?lang=en|vn` (default `en`) — `name`/`description` resolve per locale.
- **Response** (FE adds `imageSrc` from its own `/public/images` by `id`):

```ts
interface PaymentMethodOption {
  id: "vnpay" | "momo";
  name: string;         // "VNPAY" | "MoMo E-Wallet"
  description: string;  // "Bank Transfer" | "Fast & Secure"
}
```

---

### 4.6 `PUT /seat-holds`

Create the caller's soft hold for a showtime (called by the FE once, when the user commits at the seats-step CTA; re-clicking that CTA re-holds the current selection).

- **Auth:** required JWT.
- **Request:**

```ts
interface UpsertSeatHoldsDto {
  showtimeId: string;   // @IsUUID()
  seatIds: string[];    // @IsUUID(true), @ArrayNotEmpty, @ArrayMaxSize(MAX_SEATS_PER_BOOKING)
}
```

- **Semantics (Redis, set-replacement, serialised per showtime):**
  1. Validate the showtime and that every seat belongs to its room (`404`).
  2. Reject any seat that already has a committed `SeatReservation` row (`409 SEAT_TAKEN`) â€” the DB is authoritative here.
  3. Snapshot the showtime's live holds (`SCAN seat:{showtimeId}:*` + `MGET`); a seat owned by **someone else** â†’ `409 SEAT_TAKEN`.
  4. Release the caller's own holds that are no longer selected (set-replacement).
  5. Claim every selected seat with `SET â€¦ EX 600 NX`. A `nil` reply means another instance raced between the snapshot and the claim: the owner is re-read, and if it really is someone else the seats this call already claimed are rolled back before answering `409 SEAT_TAKEN`.
  6. Seats the caller already owned are re-written without `NX`, which restarts their TTL at 600 s â€” re-clicking the seats CTA restarts the countdown by design.
- **Response `200`:**

```ts
interface SeatHoldResponse {
  seatIds: string[];
  expiresAt: string;   // ISO-8601 â€” FE derives the countdown from this
  ttlSeconds: number;  // 600
}
```

- **Errors:** `409 SEAT_TAKEN` (another user holds/owns at least one seat; `details` optionally lists `` [{ code: "SEAT", message: "<label>" }] `` â€” the FE recovers by re-fetching `GET /seats`), `404 NOT_FOUND` (showtime / seats), `401 UNAUTHORIZED`, `503 SERVICE_UNAVAILABLE` (Redis offline â€” no DB fallback, see Â§5.3).

### 4.7 `GET /seat-holds?showtimeId=`

- **Auth:** required JWT.
- **Response `200`** (empty hold, never 404 â€” simpler for restore):

```ts
interface CurrentSeatHoldResponse {
  seatIds: string[];        // [] when none / expired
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

Create the booking â€” converts seat reservations into committed seats and prices everything server-side.

- **Auth:** required JWT.
- **Request:**

```ts
interface CreateBookingDto {
  showtimeId: string;   // @IsUUID()
  seatIds: string[];    // @IsUUID(true), @ArrayNotEmpty, @ArrayMaxSize(8)
  contact: {            // @ValidateNested() + @Type(ContactDto)
    name: string;       // @IsString @IsNotEmpty
    email: string;      // @IsEmail
    phone: string;      // @IsString @IsNotEmpty (format checked by FE Zod; backend may add @Matches)
  };
  combos?: { comboId: string; quantity: number }[];  // quantity 1..10
  foods?:  { foodItemId: string; quantity: number }[]; // quantity 1..10
  paymentMethod: "vnpay" | "momo";  // @IsIn(["vnpay","momo"])
}
```

- **Preflight (outside the transaction):** read the showtime's live Redis holds and reject seats held by **another user** (`409 SEAT_TAKEN`). Fast-fail only â€” when Redis is unreachable this step is logged and skipped, because the `SeatReservation` unique constraint inside the transaction is what actually guarantees correctness.
- **Transaction (single `prisma.$transaction`):**
  1. Release the caller's **own pending booking for the same showtime** if present (status â†’ `expired`, delete its reservations) â€” makes retried POSTs idempotent-by-replacement (last write wins).
  2. Validate: showtime exists (`404`); showtime start is still in the future (`409 INVALID_STATE`); every seat belongs to the showtime's room (`404`); `seatIds.length â‰¤ 8` (`400 VALIDATION_ERROR`); no blocking committed reservation owned by **anyone else** (`409 SEAT_TAKEN`).
  3. Resolve prices: seats from `SeatType.basePrice`, snacks from catalog â€” **ignore any client total**.
  4. Insert `Booking { status: "pending", totalPrice, expiresAt: now + 600s, contact* }`, `BookingSeat` rows (with resolved price), `BookingCombo`/`BookingFood` rows, `Payment { status: "pending", method, amount: totalPrice }`.
  5. Insert `SeatReservation { bookingId, ... }` for the seats â€” the arbiter. Two concurrent bookings for one seat both reach here and the loser gets `P2002` â†’ `409 SEAT_TAKEN`.
- **After commit (outside the transaction):** release the caller's Redis holds for the booked seats. Best-effort and logged on failure â€” a key left behind simply expires, and the seats stay blocked by the rows either way. Keeping Redis out of the transaction means an outage can neither abort nor roll back a booking PostgreSQL already authorised.
- **Response `201`:** full `BookingDetail` (Â§4.11) â€” the FE immediately has the authoritative breakdown.
- **Errors:** `409 SEAT_TAKEN`, `409 INVALID_STATE` (showtime past), `404 NOT_FOUND` (showtime/seat/combo/food), `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### 4.10 `POST /payments/:bookingId/pay`

Payment simulation (gateway integration later â€” contract shaped so a real VNPay/Momo redirect+callback replaces only this handler).

- **Auth:** required JWT + **ownership** (booking must belong to caller, else `404 NOT_FOUND` â€” never leak other users' bookings).
- **Request:** `{ method: "vnpay" | "momo" }`.
- **Validation:** booking `status = "pending"` and `expiresAt > now`, else `409 BOOKING_EXPIRED` (FE should re-fetch the booking and route to a failure state). Payment row must exist (created with the booking).
- **Simulation (server-side):** 50 % success. On failure, pick a reason uniformly from the FE's existing enum so i18n keys keep working:

```ts
type PaymentFailReason = "payment_declined" | "insufficient_funds" | "network_error" | "expired_card";
```

- **Effects (transaction):**
  - success â†’ `Payment { status: "success", transactionRef: "PS-" + <unique> }`, `Booking.status = "paid"`.
  - failure â†’ `Payment { status: "failed", reason }`, booking stays `pending` (retry allowed while the window is open; the same `Payment` row is updated on retry).
- **Response `200`:**

```ts
interface PayResult {
  status: "success" | "failed";
  transactionRef: string | null; // e.g. "PS-8F3KQ2ZP" â€” null on failure
  reason: PaymentFailReason | null;
}
```

### 4.11 `GET /bookings/:id`

Booking detail â€” powers both status pages (success/failed) and makes them survive a hard refresh.

- **Auth:** **read auth** (Bearer access token *or* `refreshToken` cookie, Â§2) + ownership.
- **Path:** booking UUID (`404 NOT_FOUND` when missing or owned by someone else).
- **Response `200`:**

```ts
type BookingStatus =
  | "pending" | "paid" | "confirmed" | "used"
  | "expired" | "transferred" | "cancelled" | "refunded";

interface BookingDetail {
  id: string;
  status: BookingStatus;
  totalPrice: number;
  createdAt: string;             // ISO
  expiresAt: string | null;      // payment deadline while pending; null once paid
  transactionRef: string | null; // "#PS-â€¦" footer + temporary QR payload
  payment: {
    method: "vnpay" | "momo";    // FE maps id â†’ display name/image via GET /payment-methods
    status: "pending" | "success" | "failed";
    reason: PaymentFailReason | null;
  } | null;
  showtime: {
    id: string;
    date: string;       // "YYYY-MM-DD"
    startTime: string;  // "HH:mm"  (same formatTime as GET /showtimes/:id)
    endTime: string;    // "HH:mm"
    format: string;     // "2D" | "IMAX" | â€¦
    movie: {
      id: string; title: string; slug: string;
      posterUrl: string | null; duration: number | null; ageRating: string | null;
    };                  // parity with GET /movies/:slug
    cinema: { id: string; name: string; address: string };
    room: { id: string; name: string };
  };
  seats: { id: string; label: string; type: string; price: number }[];
  //  label/type built with the Â§4.1 algorithm; type âˆˆ "Standard" | "VIP" | "SweetBox"
  combos: { id: string; name: string; quantity: number; price: number }[];
  foods:  { id: string; name: string; quantity: number; price: number }[];
  contact: { name: string; email: string; phone: string } | null;
}
```

---

## 5. Concurrency, state machine, cleanup

### 5.1 Why `SeatReservation` (and not a unique on `BookingSeat`)

- `BookingSeat` is a **history** record (price snapshot) â€” cancelled/expired bookings must keep their seats for display, but those seats must become bookable again. A unique on `(seatId, showtimeId)` there would keep blocking them; deleting rows would destroy history.
- `SeatReservation` rows are **deleted** on release, so `@@unique([showtimeId, seatId])` always reflects live availability, and the check happens inside the creating transaction â€” the DB is the arbiter, no read-then-write race survives.
- `BookingSeat` therefore gains **no** new constraint (supersedes the older `AGENTS.md` note; this document wins).

### 5.2 State machine

```
                 PUT /seat-holds                 POST /bookings
  (none) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â–º soft hold â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â–º booking pending â”€â”€pay okâ”€â”€â–º paid
                                     â”‚                                  â”‚  â–²
                    TTL 600s elapsed â”‚                                  â”‚  â””â”€â”€pay fail (retry, window open)
                    or DELETE        â”‚                                  â”‚
                                     â–¼                                  â–¼ expiresAt (10 min) elapsed
                                   (deleted) â—„â”€â”€â”€â”€â”€â”€ released â”€â”€â”€â”€ booking expired
                                                          (reservations deleted)
```

### 5.3 Redis dependency, cleanup, and availability

**Soft holds need Redis, full stop.** There is no database fallback, so when Redis is down:

| Route | Behaviour |
|---|---|
| `PUT`/`GET`/`DELETE /seat-holds` | **`503 SERVICE_UNAVAILABLE`** (`error.code = "SERVICE_UNAVAILABLE"`), immediately â€” commands are issued with `enableOfflineQueue: false`, so nothing queues behind a dead socket |
| `GET /seats` | still **200**; falls back to committed `SeatReservation` rows only (a held seat can look `idle`). Nobody can exploit that, because claiming it would require `PUT /seat-holds`, which answers 503 |
| `POST /bookings` | still works: the Redis preflight is skipped with a warning and the unique constraint carries the guarantee |
| catalog / cache routes | still work; the response cache degrades to plain PostgreSQL reads |

The app **boots** without Redis (`retryStrategy` keeps reconnecting in the background); only the hold endpoints refuse. Start it with:

```bash
docker compose up -d     # redis:7-alpine on :6379
```

**Cleanup.** Redis keys expire on their own TTL â€” there is no soft-hold row to sweep. The only cron left is `BookingsService.expireOverduePendingBookings` (`* * * * *`): pending bookings past `expiresAt` â†’ `expired`, their `pending` payments â†’ `failed`, and their `SeatReservation` rows deleted (seats free again). Lazy replacement of the caller's own pending booking inside `POST /bookings` remains as a safety net when the cron lags.

### 5.4 Concurrency outcomes

| Scenario | Result |
|---|---|
| Two users hold the same seat | first `PUT /seat-holds` wins (`SET NX`); second â†’ `409 SEAT_TAKEN` |
| Two instances claim the same seat in the same millisecond | one `SET NX` returns `nil`; the loser re-reads the owner, rolls back its own claims â†’ `409 SEAT_TAKEN` |
| Hold expires, user still on payment step | the Redis key vanishes with its TTL; user's `POST /bookings` may still succeed if seats are free â€” otherwise `409 SEAT_TAKEN`; `POST /payments` after window â†’ `409 BOOKING_EXPIRED` |
| User A holds, user B tries to book directly | `POST /bookings` preflight sees A's unexpired hold â†’ `409 SEAT_TAKEN`; if the preflight is skipped (Redis down), the unique constraint returns `409 SEAT_TAKEN` |
| Two users book the same seat concurrently | both pass the checks; one `SeatReservation` insert hits `@@unique([showtimeId, seatId])` â†’ `P2002` â†’ `409 SEAT_TAKEN` |
| Same user double-submits `POST /bookings` | own pending booking for the showtime is expired/released first â†’ replacement, never a stuck double state |
| Hard refresh mid-flow | `GET /seat-holds` + `GET /seats` restore selection & countdown; `GET /bookings/:id` restores the payment/status steps |

---

## 6. Error code catalog

Additions to `src/common/constants/error-codes.ts`:

| Code | HTTP | Thrown when |
|---|---|---|
| `SEAT_TAKEN` | 409 | hold conflict, or booking-create seat conflict |
| `BOOKING_EXPIRED` | 409 | pay attempt after the payment window / booking already expired |
| `INVALID_STATE` | 409 | e.g. paying a booking that is not `pending`; showtime already started |
| `VALIDATION_ERROR` | 400 | DTO validation (exists) |
| `NOT_FOUND` | 404 | unknown resource **or** foreign booking on ownership checks |
| `UNAUTHORIZED` | 401 | missing/invalid credentials (exists) |
| `FORBIDDEN` | 403 | reserved for future role checks (exists) |
| `SERVICE_UNAVAILABLE` | 503 | Redis unreachable â€” seat-hold endpoints only (Â§5.3); no DB fallback by design |

**Prerequisite fixes in existing code (all three applied):**

1. `http-exception.filter.ts` maps **every 409 â†’ `EMAIL_EXISTS`** â€” replace with `AppException` carrying an explicit code (the class already exists in `src/common/response/error.response.ts` but is never thrown); keep `EMAIL_EXISTS` only where auth register throws it.
2. Map Prisma errors that currently escape the filter: `P2002 â†’ 409`, `P2025 â†’ 404` (booking writes hit unique constraints by design).
3. `ValidationPipe` stays as-is; note `@ValidateNested() + @Type()` is required for the nested `contact` DTO.

---

## 7. Backend implementation checklist (order) â€” all done âœ…

1. **Migrations + regenerate** â€” `SeatReservation` model, `Booking` contact/`expiresAt`, `Payment.reason`, room-seat-config segments for rows I/J â†’ `pnpm prisma migrate dev --name booking_flow` â†’ `pnpm prisma generate`.
2. **Prerequisite fixes** â€” Â§6 filter/error-code work (`AppException`, 409 codes, P2002/P2025).
3. **Auth guards** â€” `ReadAuthGuard`, `OptionalReadAuthGuard` under `src/common/guards/`.
4. **Catalog modules** (independent, public): `combo` (Â§4.2), `food` (Â§4.3â€“4.4), `payments` static `GET /payment-methods` (Â§4.5).
5. **Seats module** â€” `GET /seats` assembly + label algorithm (Â§4.1).
6. **Bookings module** â€” seat-hold endpoints (Â§4.6â€“4.8), `POST /bookings` transaction (Â§4.9), `GET /bookings/:id` (Â§4.11), cleanup cron (Â§5.3).
7. **Payments module** â€” `POST /payments/:bookingId/pay` simulation (Â§4.10).
8. **Swagger** â€” `@ApiTags` for the new endpoints; register DTOs.

File layout follows the existing module pattern (`*.module.ts` / `*.controller.ts` / `*.service.ts` / `dto/`) and the dependency order already documented in `AGENTS.md` (Seats â†’ Combo â†’ Food â†’ Bookings â†’ Payments).

---

## 8. Frontend impact (for the FE integration pass)

1. **`features/booking/api.ts`** â€” replace mocks with `apiFetch` queries: `getSeatRows`â†’`GET /seats`, `getCombos`, `getFoodItems`, `getFoodCategories`; **new** `getPaymentMethods()` (stop importing `PAYMENT_METHODS` from `mock.ts` in the 3 current sites); `getCountdownSeconds`/`getMaxSeatsPerBooking`/`getSeatPrices` collapse into the seat-map response.
2. **Adapter at the page boundary** â€” API `kind: standard|vip|sweetbox` â†’ FE legacy `Seat.kind` (`standard â†’ "available"`), `seatPrices` keys, and regroup sweetbox segments if pixel parity with the old mock is wanted.
3. **`SelectedSeat`** gains `seatIds: string[]` (pair = 2 ids); cell `price` is already the pair total; **`maxSeats` is validated in individual seats** â€” `SeatSelectionContext.handleToggle` must count `seatIds.length` per cell (pair = 2), not cells.
4. **Hold wiring** â€” the hold is created **once**, at the seats-step CTA: `PUT /seat-holds` â†’ adopt `expiresAt` as the countdown deadline â†’ advance to the snack step (picking seats writes nothing to the server). On expiry the local selection clears and the map re-syncs; on `409 SEAT_TAKEN` the FE refetches `GET /seats`, keeps the still-idle cells selected and stays on the step.
5. **Restore** â€” on seats-step mount: `GET /seat-holds` + mark returned labels selected (own cells arrive as `idle`).
6. **`features/booking/action.ts` (new, `"use server"`)** â€” `createBooking(prevState, data)` â†’ `POST /bookings`; `payBooking(prevState, {bookingId, method, token})` â†’ `POST /payments/:bookingId/pay`; result-driven routing replaces the `sleep(2000)+random` simulation in `payment/BottomBar.tsx`.
7. **Status pages** â€” URL param `transactionId` â†’ `bookingId` (UUID); server-side `GET /bookings/:id` with `await getRequestCookie()` (read auth, Â§2) + `redirectIfUnauthorized`; renders full detail after hard refresh; `payment.method` id â†’ display name/image via the payment-methods catalog; QR/footer use `transactionRef`.
8. **Movie resolver unification** â€” credentials/payment read the `BookingMovie` snapshot adopted at the cinema step (the booking flow's only `GET /movies/:slug`, guarded by `RequireDraft`); status pages fetch it only when `?bookingId=` is absent.
9. **Snack zeroing bug** â€” `SnackSelectionContext` early-returns when all quantities hit 0 and never clears parent snacks; must clear before live orders (stale snacks would be sent to `POST /bookings`).

---

## 9. Demo / operational notes

- **Data is managed via SQL** â€” full pg_dump backup at `prisma/sql/backup.sql`; seed scripts were removed (2026-10-05).
- **Redis must be running** for the seats step â€” `docker compose up -d` (see Â§5.3). Verify with `GET /health`, which reports a separate `redis` indicator alongside `database`.
- **Showtimes are date-frozen** â€” `GET /showtimes/dates` filters `date >= today`, so before a demo either restore `backup.sql` or shift showtime dates forward, otherwise the cinema step shows no dates and every showtime reads `isAvailable: false`.
- After schema changes: `pnpm prisma migrate dev` **and** `pnpm prisma generate` (client output lives in `src/generated/prisma`).
- `GET /formats` / `GET /age-ratings` are still empty (lookup tables have no rows) â€” irrelevant to booking, but `/showtimes` returns `format` as a plain string.
- Payment simulation randomness is server-side; for deterministic e2e runs later, gate it behind an env flag (e.g. `PAYMENT_SIMULATION_MODE=random|success`) â€” not part of this contract's required surface.

---

## 10. Out of scope (separate contracts)

Tickets list/detail (`GET /tickets/*`), transfer, modify, cancel/refund, check-in QR (`POST /checkin`), wishlist, notifications, admin CRUD, real VNPay/Momo gateway integration (only the slot in Â§4.10 is reserved).
