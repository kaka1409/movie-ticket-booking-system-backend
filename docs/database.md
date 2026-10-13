# Database

PostgreSQL schema for the PrimeSeat booking backend â€” 28 tables / 28 Prisma models.

- **Source of truth**: [`prisma/schema.prisma`](../prisma/schema.prisma) (Prisma 7, `prisma-client` generator â†’ `src/generated/prisma`)
- **DDL snapshot**: [`prisma/schema.sql`](../prisma/schema.sql) (reference copy; migrations under `prisma/migrations/` are what actually run)
- **Data backup**: `prisma/sql/backup.sql` â€” full pg_dump (schema + data, pg_dump 18.6, snapshot 2026-10-05). Restore steps: [`demo-runbook.md`](demo-runbook.md)
- Seed scripts were removed (2026-10-05); data is managed via SQL (see `AGENTS.md` â†’ Step 2).

All ids are UUID (`@default(uuid())`), timestamps are `timestamptz`. Table names use snake_case via `@@map`.

---

## 1. Tables by domain

### Identity

| Table | Model | Purpose |
|---|---|---|
| `user` | `User` | Accounts. `role` = `USER`/`ADMIN`; `fullname` is exposed as `name` in the API |
| `refresh_token` | `RefreshToken` | Refresh sessions â€” plaintext token, `revoked` flag, `expires_at`; deleted rows cascade from `user` |

### Movie catalog

| Table | Model | Purpose |
|---|---|---|
| `movie` | `Movie` | Films. `status` plain string, `slug` unique, featured fields (`is_featured`, `featured_from/to`, `featured_label`, `featured_description`), `rating` `Decimal(2,1)` |
| `genre` | `Genre` | Genre lookup (`name` unique, `sort_order`, `is_active`) |
| `movie_genre` | `MovieGenre` | movie â†” genre (N:1) |
| `format` | `Format` | Showtime format lookup (`2D`, `IMAX`â€¦) â€” table currently empty |
| `age_rating` | `AgeRating` | Age rating lookup (`P`, `PG-13`â€¦) â€” table currently empty |
| `cast_member` | `CastMember` | Cast lookup |
| `movie_cast` | `MovieCast` | movie â†” cast with per-movie `role_name` |

### Venue & seating

| Table | Model | Purpose |
|---|---|---|
| `cinema` | `Cinema` | Theatres (`name`, `address`, `badge`) |
| `room` | `Room` | Screens per cinema |
| `seat_type` | `SeatType` | `Standard` / `VIP` / `SweetBox` with `base_price` (VND) |
| `seat` | `Seat` | Physical seat: `room`, `row_label`, `seat_number`, `seat_type` |
| `room_seat_config` | `RoomSeatConfig` | Row segment layout (couple-pair ranges for SweetBox rows I/J) |

### Schedule

| Table | Model | Purpose |
|---|---|---|
| `showtime` | `Showtime` | Screening: `movie` + `room`, `date`, `start_time`, `end_time`, `format` (plain string), `price` |

### Booking & payment

| Table | Model | Purpose |
|---|---|---|
| `booking` | `Booking` | Order header: `user`, `showtime`, contact fields, `total_price`, `status`, `expires_at` (payment window) |
| `booking_seat` | `BookingSeat` | Historical seat line items (`price` per seat) |
| `seat_reservation` | `SeatReservation` | **Live availability arbiter** â€” only committed rows today (`booking_id` set); soft holds moved to Redis (Â§6), so `expires_at` is unused |
| `payment` | `Payment` | One per booking (`booking_id` unique), `amount`, `status`, `transaction_ref` unique, `reason` |
| `ticket_transfer` | `TicketTransfer` | Transfer records (`sender`, `recipient`, optional `payment`) |
| `refund` | `Refund` | One per refunded payment (`payment_id` unique) |

### Concessions

| Table | Model | Purpose |
|---|---|---|
| `combo` | `Combo` | Combo catalog (`price`) |
| `booking_combo` | `BookingCombo` | booking â†” combo line items |
| `food_item` | `FoodItem` | Food catalog (`category`, `price`) |
| `booking_food` | `BookingFood` | booking â†” food line items |

### Social

| Table | Model | Purpose |
|---|---|---|
| `review` | `Review` | Ratings/comments, one per user per movie |
| `wishlist` | `Wishlist` | user â†” movie saves |
| `notification` | `Notification` | user (â†” movie) notifications |

---

## 2. Foreign keys & restore order

Cascade rules come from the schema: auth/booking-child rows cascade (`refresh_token`, `booking_seat`, `seat_reservation`, `booking_combo`, `booking_food`, `ticket_transfer` â†’ `booking`); everything else without an explicit `onDelete` uses Prisma's default for required FKs (`Restrict`).

**Insert order (parents first)** â€” relevant for hand-written restore SQL; `pg_dump`/pgAdmin Restore already orders statements correctly:

| Tier | Tables | Depends on |
|---|---|---|
| 1 | `user`, `genre`, `format`, `age_rating`, `cast_member`, `seat_type`, `cinema`, `combo`, `food_item` | â€” |
| 2 | `refresh_token` Â· `room` Â· `movie` Â· `movie_genre` Â· `movie_cast` | `user` Â· `cinema` Â· `genre`/`cast_member` |
| 3 | `seat`, `room_seat_config` | `room`, `seat_type` |
| 4 | `showtime` | `movie`, `room` |
| 5 | `booking` | `user`, `showtime` |
| 6 | `booking_seat`, `seat_reservation`, `booking_combo`, `booking_food`, `payment`, `ticket_transfer` | `booking` (+ `seat` / `combo` / `food_item` / `user`) |
| 7 | `refund`, `review`, `wishlist`, `notification` | `payment` / `movie` / `user` |

Delete order is the reverse (or `TRUNCATE â€¦ CASCADE`).

### Key relations

```
user â”€â”¬â”€< refresh_token            cinema â”€< room â”€â”¬â”€< seat â”€< seat_reservation >â”€ showtime >â”€ movie
      â”œâ”€< booking â”€â”¬â”€< booking_seat                â”‚          â””â”€< room_seat_config
      â”‚            â”œâ”€< seat_reservation            â””â”€< showtime
      â”‚            â”œâ”€< booking_combo
      â”‚            â”œâ”€< booking_food
      â”‚            â”œâ”€< payment â”€< refund (1:1)
      â”‚            â”œâ”€< ticket_transfer (sender, recipient)
      â”‚            â””â”€< review / wishlist / notification
      â””â”€< review / wishlist / notification
movie â”€â”¬â”€< movie_genre >â”€ genre
       â”œâ”€< movie_cast >â”€ cast_member
       â””â”€< showtime
```

---

## 3. Unique constraints

| Table | Constraint | Why |
|---|---|---|
| `user` | `email` | one account per email |
| `refresh_token` | `token` | token lookup |
| `movie` | `slug` | URL key for `GET /movies/:slug` |
| `genre` / `format` / `age_rating` | `name` | lookup dedupe |
| `seat` | `(room_id, row_label, seat_number)` | physical seat identity |
| `room_seat_config` | `(room_id, row_label, segment_start)` | segment layout identity |
| `seat_reservation` | `(showtime_id, seat_id)` | **concurrency arbiter** â€” double-book insert â†’ `P2002` â†’ `409 SEAT_TAKEN` (this, not Redis, is what prevents a double sale) |
| `booking_seat` | `(booking_id, seat_id)` | no duplicate lines per booking |
| `booking_combo` | `(booking_id, combo_id)` | dedupe |
| `booking_food` | `(booking_id, food_item_id)` | dedupe |
| `payment` | `booking_id` (1:1), `transaction_ref` | one payment per booking; unique reference |
| `refund` | `payment_id` (1:1) | one refund per payment |
| `review` | `(user_id, movie_id)` | one review per user per movie â†’ `409 ALREADY_REVIEWED` |

---

## 4. Status vocabularies (plain strings in the DB)

| Column | Values | Written by |
|---|---|---|
| `user.role` | `USER` \| `ADMIN` | register (default `USER`), seed |
| `movie.status` | `now_showing` \| `coming_soon` \| `ended` | `MovieStatus` enum in code |
| `booking.status` | `pending` \| `paid` \| `confirmed` \| `used` \| `expired` \| `transferred` \| `cancelled` \| `refunded` | booking/payment flows â€” this app currently produces `pending â†’ paid` and `pending â†’ expired` (see [`booking-api-contract.md`](booking-api-contract.md) Â§3.4) |
| `payment.status` | `pending` \| `success` \| `failed` | payment simulation + expiry cron |
| `refresh_token.revoked` | boolean | refresh rotation, logout |
| showtime availability | *not stored* | computed as `start datetime > now` in `ShowtimesService` |

Constants live in `src/common/constants/booking.ts` (booking/payment vocabularies) and `src/modules/movies/enum/movie-status.enum.ts`.

---

## 5. Money & numeric notes

- **VND amounts** are `Decimal` columns without scale: `seat_type.base_price`, `combo.price`, `food_item.price`, `booking.total_price`, `booking_seat.price`, `payment.amount`, `refund.amount`. Prices are integers in practice; the booking flow prices **server-side** (contract Â§4.9).
- `movie.rating` is `Decimal(2, 1)` (0â€“10 scale) â€” the API converts it with `Number()`.
- Seat prices are derived from `seat_type.base_price` per room/row via `room_seat_config` segments; SweetBox pair price = 2 Ã— 280 000 VND.

---

## 6. Redis â€” soft seat holds (not a table)

Live seat holds are deliberately **not** rows. They are Redis keys:

| | |
|---|---|
| key | `seat:{showtimeId}:{seatId}` |
| value | `userId` of the holder |
| TTL | 600 s (`SEAT_HOLD_TTL_SECONDS`), restarted on every `PUT /seat-holds` |
| enumeration | `SCAN seat:{showtimeId}:*` â€” `KEYS` is never used |
| owner | `src/modules/seats/seat-holds.service.ts` |

What that means for the schema:

- `seat_reservation` only ever holds **committed** rows â€” `booking_id` is set on
  every insert and `expires_at` stays `NULL`. Both columns are retained so no
  migration with zero behaviour change is required.
- Expiry needs no sweep: the key disappears with its TTL. The every-minute
  `expireOverduePendingBookings` cron only expires pending bookings and deletes *their*
  reservations.
- The value being the holder id is what lets `GET /seats` mark your own hold as
  `idle` while everyone else's is `occupied`, and lets `POST /bookings` ignore
  its own seats when scanning for blockers.
- Redis down â‡’ `/seat-holds` answers `503`, PostgreSQL is untouched, and the
  `(showtime_id, seat_id)` unique still guarantees no double booking.
  See [`booking-api-contract.md`](booking-api-contract.md) Â§5.3.

---

## Maintenance

> **Rule**: schema changes go through `pnpm prisma migrate dev --name <name>` (then `pnpm prisma generate`) â€” never edit `schema.sql` by hand as the primary change, and update this document when adding/removing tables, FKs, uniques, or status values.
