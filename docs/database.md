# Database

PostgreSQL schema for the PrimeSeat booking backend - 40 tables / 40 Prisma models.

- **Source of truth**: [`prisma/schema.prisma`](../prisma/schema.prisma) (Prisma 7, `prisma-client` generator → `src/generated/prisma`)
- **DDL snapshot**: [`prisma/sql/schema.sql`](../prisma/sql/schema.sql) — generated (`prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`) plus the raw CHECK/EXCLUDE/partial-index block from §6; migrations under `prisma/migrations/` are what actually run
- **Data backup**: `prisma/sql/backup.sql` — full pg_dump (schema + data, pg_dump 18.6, snapshot 2026-10-21). Restore steps: [`demo-runbook.md`](demo-runbook.md)
- Seed scripts were removed (2026-10-05); data is managed via SQL (see `AGENTS.md` → Step 2).

All ids are UUID (`@default(uuid())`), timestamps are `timestamptz`. Table names use snake_case via `@@map`.

---

## 1. Tables by domain

### Identity

| Table           | Model          | Purpose                                                                                            |
| --------------- | -------------- | -------------------------------------------------------------------------------------------------- |
| `user`          | `User`         | Accounts. `role` = `USER`/`ADMIN`; `status` = `active`/`banned` (`UserStatus` enum — ban revokes refresh tokens and login/refresh refuse with `ACCOUNT_BANNED`; history untouched); `fullname` is exposed as `name` in the API; `email_verified_at` NULL = unverified (login → `403 EMAIL_NOT_VERIFIED`; pre-gate accounts backfilled to `created_at`); `google_sub` = Google account subject for GIS sign-in (unique, NULL = password-only; verified email match links it onto an existing account) |
| `refresh_token` | `RefreshToken` | Refresh sessions — plaintext token, `revoked` flag, `expires_at`; deleted rows cascade from `user` |
| `email_token`   | `EmailToken`   | Single-use, purpose-scoped mailbox proof (`purpose` = `EmailTokenPurpose`: `VERIFY_EMAIL`/`RESET_PASSWORD`/`VERIFY_NEW_EMAIL`). Only `token_hash` (sha256 of the raw token) is stored; `used_at` marks consumption, `expires_at` the TTL (24 h verify / 1 h reset). VERIFY_NEW_EMAIL rows carry the target address in `new_email` — consuming one rewrites `user.email` + stamps `email_verified_at` + revokes sessions. Consumed via conditional `updateMany` — never read-then-write |

### Movie catalog

| Table         | Model        | Purpose                                                                                                                                                                                                                                                                    |
| ------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `movie`       | `Movie`      | Films. `status` (`MovieStatus` enum: `now_showing`/`coming_soon`/`ended`), `slug` unique, `age_rating_id` FK→`age_rating`, featured fields (`is_featured`, `featured_from/to`, `featured_label`, `featured_description`), `rating` `Decimal(3,1)` nullable = review average (`NULL` = not rated yet), `language` plain string |
| `movie_research_candidate` | `MovieResearchCandidate` | TMDB discoveries with AI enrichment, market/source metadata, review status and optional imported movie link |
| `movie_research_run` | `MovieResearchRun` | Daily or admin-triggered discovery run history and result counts |
| `genre`       | `Genre`      | Genre lookup (`name` unique, `sort_order`, `is_active`)                                                                                                                                                                                                                    |
| `movie_genre` | `MovieGenre` | movie ↔ genre (N:1)                                                                                                                                                                                                                                                        |
| `format`      | `Format`     | Showtime format lookup (`name` unique: `2D`, `IMAX`, `4DX`)                                                                                                                                                                                                                |
| `age_rating`  | `AgeRating`  | Age rating lookup (`name` unique: `P`, `PG-13`, `R`, `NC-17`)                                                                                                                                                                                                              |
| `cast_member` | `CastMember` | Cast lookup                                                                                                                                                                                                                                                                |
| `movie_cast`  | `MovieCast`  | movie ↔ cast with per-movie `role_name` + `sort_order` (billing order per movie)                                                                                                                                                                                            |

### Venue & seating

| Table              | Model            | Purpose                                                        |
| ------------------ | ---------------- | -------------------------------------------------------------- |
| `cinema`           | `Cinema`         | Theatres (`name`, `address`, `badge`)                          |
| `room`             | `Room`           | Screens per cinema (`name`, `name_vi`)                        |
| `seat_type`        | `SeatType`       | `Standard` / `VIP` / `SweetBox` with `base_price` (VND)        |
| `seat`             | `Seat`           | Physical seat: `room`, `row_label`, `seat_number`, `seat_type` |
| `room_seat_config` | `RoomSeatConfig` | Row segment layout (couple-pair ranges for SweetBox rows I/J)  |

### Schedule

| Table      | Model      | Purpose                                                                                |
| ---------- | ---------- | -------------------------------------------------------------------------------------- |
| `showtime` | `Showtime` | Screening: `movie` + `room`, `date`, `start_time`, `end_time`, `format_id` FK→`format` |

### Booking & payment

| Table                  | Model                | Purpose                                                                                                                                                                                                                                                                                                                                             |
| ---------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `booking`              | `Booking`            | Order header: `user`, `showtime`, contact fields, `total_price`, `status`, `expires_at` (payment window)                                                                                                                                                                                                                                            |
| `booking_seat`         | `BookingSeat`        | Historical seat line items (`price` per seat)                                                                                                                                                                                                                                                                                                       |
| `seat_reservation`     | `SeatReservation`    | **Live availability arbiter** — committed rows only (`booking_id` required); soft holds moved to Redis (§7)                                                                                                                                                                                                                                         |
| `payment`              | `Payment`            | Row per attempt (`booking_id` **not** unique — retries; `booking_id` stays required even for a transfer charge, because it is the ticket's original order and the sender's refund route), `transfer_id` (set only when `kind='transfer'` — the accepted deal this charge pays for), `amount`, `status`, `kind` (`booking`/`transfer`; the `modification_topup`/`modification_refund` members are reserved and unused — modifications are same-price only), `transaction_ref` unique, `reason`, `method` (real FK → `payment_method.id`, `RESTRICT`), plus the provider handle (`provider_request_id`, `pay_url`, `qr_payload`, `deeplink`, `expires_at`, `ipn_received_at`, `paid_at`, `raw_ipn`, plus the VNPay refund handle `vnp_transaction_no`/`vnp_transaction_date` persisted from the IPN (TEXT — VNPay's `yyyymmddHHMMSS` wall-clock string, null for other gateways and pre-existing rows) |
| `payment_method`       | `PaymentMethodOption` | Display catalog behind `GET /payment-methods`: PK `id` **is** the `PaymentMethod` enum, `name_en`/`name_vi`, `description_en`/`description_vi`, `sort_order`, `is_active`. Label + order + kill switch are data; whether a method is *sellable* stays runtime state (`is_active && registry.isEnabled(id)`), never a column. Referenced by `payment.method` (FK `RESTRICT`), so a row cannot be dropped while payments of that method exist |
| `ticket`               | `Ticket`             | Entitlement per paid booking (`booking_id` unique): `owner_id`, `qr_token` unique, `status` (`TicketStatus`: `active`/`used`/`expired`/`cancelled`/`refunded`), `used_at` (check-in stamp), `revoked_at` kills transfer QR, `reminder_sent_at` (dedupe stamp for the one `showtime_reminder`; no index — the sweep pre-filters on `showtime.date`, and the table stays small)                                                        |
| `ticket_transfer`      | `TicketTransfer`     | Whole-ticket transfer (`sender`, `recipient`), `status` (`TransferStatus`), `amount` — the booking total (seats + snacks) frozen when the offer opens and what the recipient must pay, `payment_expires_at` — stamped once at accept, `null` while the decision is open. No seat subset and no snack flag                                                                                                                                  |
| `ticket_modification`  | `TicketModification` | Audit row per change (`ticket_id` **unique** = one change per ticket, the concurrency arbiter): `actor_id`, `from_/to_showtime_id` (**nullable**, FK → `showtime` `SET NULL`: a showtime deleted after the booking moved away leaves the audit row intact and its pointer empty), `from_/to_seat_ids` (`TEXT[]`). No money columns — a modification never reprices                                                                                                                                  |
| `refund`               | `Refund`             | Refund rows — **1:N per payment** (`payment_id` indexed, not unique); carries the provider refund ids, `raw_payload`, `completed_at`, `failure_reason`, dispatch `attempts` + `claim_token` fencing (the row IS the provider-refund outbox) |
| `settlement_reconciliation` | `SettlementReconciliation` | Durable obligation when a settled transfer's sender-refund target cannot be proven (`transfer_id` unique, `reason`, `status` pending/resolved + `resolution_note`). Operator queue — resolved rows kept as audit, never deleted |

### Infrastructure

| Table             | Model            | Purpose                                                                                                                                                                                                                                                                                                        |
| ----------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `idempotency_key` | `IdempotencyKey` | One `Idempotency-Key` per `(user, route)`: `request_hash` (canonical params+body), `status` (`IdempotencyStatus`: `in_progress`/`completed`), `response_body` (the replayed envelope), `expires_at` (24 h TTL, hourly purge cron). The unique `(user_id, route, key)` is the arbiter — never a read-then-write |
| `email_message`    | `EmailMessage`   | Async-mail outbox (booking e-tickets): `kind` open string (`booking_eticket`), `payload` Json snapshot (display-ready fields — the worker never re-queries business tables), `status` (`EmailMessageStatus`: `PENDING`/`PROCESSING`/`SUCCEEDED`/`FAILED`), `attempts` counted at claim, `claim_token` UUID fencing, `provider_message_id`, `failure_reason`, `completed_at`. `booking_id` is `SetNull` — the mail obligation outlives a deleted booking |
| `contact_message`  | `ContactMessage` | One-way support inbox (`POST /contact`): `name?`, `email`, `subject`, `message`, `status` (`ContactMessageStatus`: `NEW`/`READ`/`REPLIED`/`CLOSED`, default `NEW`), `user_id` optional FK → `user` **SetNull** (a deleted account never takes the message with it). Admin reads via `/admin/contact-messages`; no reply thread — replies go out from the admin's own mailbox |

### Concessions

| Table           | Model          | Purpose                                       |
| --------------- | -------------- | --------------------------------------------- |
| `combo`         | `Combo`        | Combo catalog (`price`, `is_active` — admin toggle; false hides from the snack step while `BookingCombo` history stays) |
| `booking_combo` | `BookingCombo` | booking ↔ combo line items (snapshot `price`) |
| `food_item`     | `FoodItem`     | Food catalog (`category`, `price`, `is_active` — same toggle semantics) |
| `booking_food`  | `BookingFood`  | booking ↔ food line items (snapshot `price`)  |

### Social

| Table          | Model          | Purpose                                  |
| -------------- | -------------- | ---------------------------------------- |
| `review`       | `Review`       | Ratings/comments, one per user per movie; `deleted_at` = moderation soft delete (ADMIN branch of `DELETE /reviews/:id`; owner deletes stay hard; live-only partial index `review_deleted_at_live_idx WHERE deleted_at IS NULL`). `upvote_count`/`downvote_count` are denormalized tallies recomputed from `review_vote` inside the vote transaction |
| `review_vote`  | `ReviewVote`   | one helpfulness vote per user per review (`PK (review_id, user_id)`); the author can never vote on their own review (`403 SELF_VOTE`) |
| `wishlist`     | `Wishlist`     | user ↔ movie saves                       |
| `notification` | `Notification` | user (↔ movie) notifications             |

---

## 2. Foreign keys & restore order

`onDelete` is explicit on every FK. **Cascade** (child dies with its parent): `refresh_token`→`user`; `booking_seat`/`seat_reservation`/`booking_combo`/`booking_food`/`payment`→`booking`; `ticket_transfer`→`ticket`; `refund`→`payment`; `room`/`seat`/`room_seat_config`→`cinema`/`room`; `movie_genre`/`movie_cast`→`movie`; `review`/`review_vote`/`wishlist`/`notification`/`email_token`/`email_message`→`user`/`movie`/`review`; `email_message`→`booking` is **Set null** (the mail obligation outlives the order); `contact_message.user_id` → `user` is **Set null** for the same reason. **Restrict** (lookups and history that must outlive a delete): `movie.age_rating_id`, `showtime.movie/room/format`, `booking.user/showtime`, `ticket.booking/owner`, `ticket_transfer.sender/recipient`, `payment.transfer_id`, `payment.method` (the catalog row), `seat_type`/`seat`/`combo`/`food_item` references, `genre` reference. **Set null** (history that outlives its parent without blocking the delete): `ticket_modification.from_showtime_id`/`to_showtime_id` — the row survives because its unique `ticket_id` is the one-change lock.

**Insert order (parents first)** — relevant for hand-written restore SQL; `pg_dump`/pgAdmin Restore already orders statements correctly:

| Tier | Tables                                                                                                                                      | Depends on                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1    | `user`, `genre`, `format`, `age_rating`, `cast_member`, `seat_type`, `cinema`, `combo`, `food_item`, `payment_method`, `movie_research_run` | —                                                              |
| 2    | `refresh_token` · `email_token` · `room` · `movie` · `movie_genre` · `movie_cast` · `movie_research_candidate`                          | `user` · `cinema` · `genre`/`cast_member` · `movie`            |
| 3    | `seat`, `room_seat_config`                                                                                                                  | `room`, `seat_type`                                            |
| 4    | `showtime`                                                                                                                                  | `movie`, `room`                                                |
| 5    | `booking`                                                                                                                                   | `user`, `showtime`                                             |
| 6    | `booking_seat`, `seat_reservation`, `booking_combo`, `booking_food`, `payment`, `ticket`, `ticket_transfer`                                 | `booking`/`ticket` (+ `seat` / `combo` / `food_item` / `user`) |
| 7    | `refund`, `settlement_reconciliation`, `review`, `wishlist`, `notification`, `ticket_modification`, `email_message`, `contact_message`    | `payment` / `transfer` / `movie` / `user` / `ticket` / `booking` / `showtime` |
| 8    | `review_vote`                                                                                                                               | `review`, `user`                                               |

Delete order is the reverse (or `TRUNCATE … CASCADE`).

### Key relations

```
user ─┬─< refresh_token            cinema ─< room ─┬─< seat ─< seat_reservation >─ showtime >─ movie
      ├─< booking ─┬─< booking_seat                │          └─< room_seat_config
      │            ├─< seat_reservation            └─< showtime
      │            ├─< booking_combo
      │            ├─< booking_food
      │            ├─< payment ─< refund (1:N)
      │            ├─< ticket ─< ticket_transfer >─ payment (kind='transfer')
      │            └─< review / wishlist / notification
      ├─< email_token / email_message
      └─< review / wishlist / notification
movie ─┬─< movie_genre >─ genre
       ├─< movie_cast >─ cast_member
       ├─> age_rating (FK, Restrict)
       └─< showtime >─ format (FK, Restrict)
```

---

## 3. Unique constraints

| Table                             | Constraint                                                                                       | Why                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `user`                            | `email`                                                                                          | one account per email                                                                                                       |
| `refresh_token`                   | `token`                                                                                          | token lookup                                                                                                                |
| `movie`                           | `slug`                                                                                           | URL key for `GET /movies/:slug`                                                                                             |
| `genre` / `format` / `age_rating` | `name`                                                                                           | lookup dedupe                                                                                                               |
| `seat`                            | `(room_id, row_label, seat_number)`                                                              | physical seat identity                                                                                                      |
| `room_seat_config`                | `(room_id, row_label, segment_start)`                                                            | segment layout identity                                                                                                     |
| `seat_reservation`                | `(showtime_id, seat_id)`                                                                         | **concurrency arbiter** — double-book insert → `P2002` → `409 SEAT_TAKEN` (this, not Redis, is what prevents a double sale) |
| `booking_seat`                    | `(booking_id, seat_id)`                                                                          | no duplicate lines per booking                                                                                              |
| `booking_combo`                   | `(booking_id, combo_id)`                                                                         | dedupe                                                                                                                      |
| `booking_food`                    | `(booking_id, food_item_id)`                                                                     | dedupe                                                                                                                      |
| `payment`                         | `transaction_ref`                                                                                | unique reference (`booking_id` is indexed, **not** unique — retries + top-ups)                                              |
| `payment`                         | `booking_id` **partial** (`kind='booking' AND status='pending' AND transaction_ref IS NOT NULL`) | one live payment intent per booking — raw SQL only, see §6                                                                  |
| `payment`                         | `transfer_id` **partial** (`kind='transfer' AND status='pending' AND transaction_ref IS NOT NULL`) | one live payment intent per accepted transfer — raw SQL only, see §6                                                        |
| `ticket_transfer`                 | `ticket_id` **partial** (`WHERE status IN ('pending','awaiting_payment')`)                       | one **open** transfer per ticket — raw SQL only, see §6                                                                     |
| `ticket_modification`             | `ticket_id`                                                                                      | one change per ticket → `409 MODIFICATION_LIMIT_REACHED` (insert-first, so concurrent changes cannot both win)              |
| `refund`                          | — (`payment_id` indexed)                                                                         | **1:N** — a payment can be refunded more than once                                                                          |
| `review`                          | `(user_id, movie_id)`                                                                            | one review per user per movie → `409 ALREADY_REVIEWED`                                                                      |
| `review_vote`                     | `(review_id, user_id)` (PK)                                                                      | one vote per user per review — switching sides overwrites the row                                                           |
| `email_token`                     | `token_hash`                                                                                     | only the sha256 of the raw token is stored — a DB read cannot mint a usable link                                            |
| `settlement_reconciliation`       | `transfer_id`                                                                                    | one obligation per deal — a replayed settlement cannot duplicate it                                                          |

---

## 4. Status vocabularies (native PostgreSQL enums)

Closed vocabularies are native PG `ENUM` types (DB-level validation + generated TS types). Member names **are** the wire strings, so the DB label, the Prisma client value and the JSON API all read the same — no boundary translation.

| Enum                | Values                                                                                                            | Used by                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `UserRole`          | `USER` · `ADMIN`                                                                                                  | `user.role`              |
| `UserStatus`        | `active` · `banned`                                                                                               | `user.status` (default `active`) |
| `MovieStatus`       | `now_showing` · `coming_soon` · `ended`                                                                           | `movie.status`           |
| `BookingStatus`     | `pending` · `paid` · `expired` · `cancelled`                                                                      | `booking.status`         |
| `PaymentMethod`     | `vnpay` · `momo` · `simulated`                                                                                    | `payment.method`, `payment_method.id` |
| `PaymentStatus`     | `pending` · `success` · `failed` · `expired`                                                                      | `payment.status`         |
| `PaymentKind`       | `booking` · `transfer` · `modification_topup`\* · `modification_refund`\*                                         | `payment.kind`           |
| `PaymentFailReason` | `payment_declined` · `insufficient_funds` · `network_error` · `expired_card` · `user_cancelled` · `gateway_error` | `payment.reason`         |
| `RefundStatus`      | `pending` · `processing` · `succeeded` · `failed`                                                                 | `refund.status`          |
| `RefundReason`      | `user_cancelled` · `transfer_settlement` · `modification_downgrade`\* · `payment_after_expiry` · `duplicate_payment` | `refund.reason`          |
| `TicketStatus`      | `active` · `used` · `expired` · `cancelled` · `refunded`                                                          | `ticket.status`          |
| `TransferStatus`    | `pending` · `awaiting_payment` · `accepted` · `declined` · `cancelled` · `expired`                                | `ticket_transfer.status` |
| `ReviewVoteValue`   | `up` · `down`                                                                                                     | `review_vote.value`      |
| `EmailTokenPurpose` | `VERIFY_EMAIL` · `RESET_PASSWORD` · `VERIFY_NEW_EMAIL`                                                    | `email_token.purpose`    |
| `EmailMessageStatus`| `PENDING` · `PROCESSING` · `SUCCEEDED` · `FAILED`                                                                | `email_message.status`   |
| `SettlementReconciliationStatus` | `pending` · `resolved`                                                                              | `settlement_reconciliation.status` |
| `ContactMessageStatus` | `NEW` · `READ` · `REPLIED` · `CLOSED`                                                             | `contact_message.status` (default `NEW`) |

Open catalogs stay plain strings: `notification.type`, `food_item.category`. `refresh_token.revoked` is boolean; showtime availability is _not stored_ — computed as `start datetime > now` in `ShowtimesService`. Import generated enums from `src/generated/prisma/client` (e.g. `import { MovieStatus } from 'src/generated/prisma/client'`). DB-level `CHECK`/`EXCLUDE` constraints (listed only in raw SQL) are in §6.

`*` = reserved vocabulary: the member exists in the PG enum (removing an enum value needs a type rebuild) but no code path writes it. `cancelled` in `TicketStatus` is the same story — refunds use `refunded`.

---

## 5. Money & numeric notes

- **VND amounts** are `Decimal(12, 2)`: `seat_type.base_price`, `combo.price`, `food_item.price`, `booking.total_price`, `booking_seat.price`, `booking_combo.price`, `booking_food.price`, `payment.amount`, `refund.amount`, `ticket_transfer.amount`. Prices are integers in practice; the booking flow prices **server-side** (contract §4.9). `ticket_transfer.amount` is a snapshot of `booking.total_price` at offer time — the money invariant is recipient pays exactly that, sender is refunded exactly that.
- **Snapshots**: `booking_seat.price` / `booking_combo.price` / `booking_food.price` freeze the price at purchase time so a later catalog change never rewrites what the buyer paid (sum equals `booking.total_price`).
- `movie.rating` is `Decimal(3, 1)` **nullable** (0–10 scale) — the crowd's score only: the average of the non-deleted reviews, `NULL` while the movie has none. There is no editorial fallback and no `0` sentinel, so `NULL` is the single "not rated yet" signal every read path (cards, hero, `ratingMin/Max`, related-movies ranking) must handle. It is recomputed inside each review write's transaction.
- Seat prices are derived from `seat_type.base_price` per room/row via `room_seat_config` segments; SweetBox pair price = 2 × 280 000 VND.

### Timezone convention

| Column kind                                                                         | Meaning                        | How the app reads it                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `timestamptz` (`created_at`, `expires_at`, `issued_at`, `used_at`, `revoked_at`, …) | a real instant                 | DB session pinned to **UTC** (`PrismaService` pool `options: '-c timezone=UTC'`); Prisma 7's `@prisma/adapter-pg` drops the offset from PG's text form, so a Bangkok session read every instant 7 h ahead                                                         |
| `date` / `time` (`showtime.date`, `start_time`, `end_time`)                         | cinema wall clock, **no zone** | decoded by the adapter into UTC-encoded Dates, so the clock lives in the UTC fields: read with UTC getters (`formatTime`), and resolve a `date` + `time` pair with `wallClockToInstant` against `CINEMA_TIME_ZONE` (`Asia/Ho_Chi_Minh`) - never the host timezone |
| `date` (`movie.release_date`)                                                       | calendar day                   | compared as a date, no zone conversion                                                                                                                                                                                                                            |

Consequence: booking/payment windows are compared **in SQL** (`expires_at > now`), never against the Node clock; wall-clock sweeps widen their date pre-filter and let the exact per-row check decide (see `architecture.md` §5).

---

## 6. Database-level integrity constraints (raw SQL only)

These live **only** in the migration SQL (`prisma/migrations/20261017094938_harden_schema_enums_and_constraints/` + `20261022050304_add_payment_intent/` + `20261024043952_transfer_whole_ticket_payment/` + `20261102140000_review_votes/`) — Prisma's schema language cannot express them, so `prisma migrate diff` ignores them (no drift). All present in the running DB:

- **`CHECK` — numeric ranges / non-negativity**: `movie_rating_range` (0–10, `NULL` passes), `review_rating_range` (1–10), `review_vote_counts_nonneg` (`upvote_count`/`downvote_count` ≥ 0), `seat_type_base_price_nonneg`, `combo_price_nonneg`, `food_item_price_nonneg`, `booking_total_price_nonneg`, `booking_seat_price_nonneg`, `booking_combo_price_nonneg`, `booking_food_price_nonneg`, `payment_amount_nonneg`, `refund_amount_nonneg`, `booking_combo_quantity_pos` (`> 0`), `booking_food_quantity_pos` (`> 0`).
- **`EXCLUDE` — no double-booked room**: `showtime_room_no_overlap` uses `btree_gist` to forbid two showtimes in the same room whose `[start, end)` ranges overlap.
  ```sql
  EXCLUDE USING gist (
    room_id WITH =,
    tsrange(date + start_time,
            date + CASE WHEN end_time <= start_time THEN end_time + interval '1 day' ELSE end_time END,
            '[)') WITH &&
  )
  ```
  The `CASE` makes **overnight** showtimes (end on the next day) span correctly.
- **Partial `UNIQUE` — one open transfer per ticket**: `ticket_transfer_one_open_per_ticket`
  ```sql
  CREATE UNIQUE INDEX "ticket_transfer_one_open_per_ticket"
    ON "ticket_transfer" ("ticket_id")
    WHERE status IN ('pending', 'awaiting_payment');
  ```
  Both live states own the ticket's future — `pending` (waiting for the recipient) and `awaiting_payment` (accepted, waiting for the money) — so a second offer cannot open while either exists. `accepted`/`declined`/`cancelled`/`expired` rows are history and stay unconstrained. The create path pre-checks `getPendingTransferByTicketId`, which is check-then-act; this index is the real arbiter. A lost race raises `P2002`, mapped by `TicketTransferService` back to the same 409 `CONFLICT`.
- **Partial `UNIQUE` — one live payment intent per booking**: `payment_one_pending_intent_per_booking`
  ```sql
  CREATE UNIQUE INDEX "payment_one_pending_intent_per_booking"
    ON "payment" ("booking_id")
    WHERE kind = 'booking' AND status = 'pending' AND transaction_ref IS NOT NULL;
  ```
  Only a pending row that carries a provider order id is an intent, so the plain attempt inserted with the booking stays exempt and every closed attempt stays in the table as history. `PaymentIntentService` expires the previous attempts and inserts the new one in a single transaction; a concurrent create that loses the race gets `P2002` and replays the winner's intent instead of a 409.
- **Partial `UNIQUE` — one live payment intent per transfer**: `payment_one_pending_transfer_intent`
  ```sql
  CREATE UNIQUE INDEX "payment_one_pending_transfer_intent"
    ON "payment" ("transfer_id")
    WHERE kind = 'transfer' AND status = 'pending' AND transaction_ref IS NOT NULL;
  ```
  The booking-level index is scoped to `kind = 'booking'`, so the two never collide. Same arbiter rule: the recipient's get-or-create replays the winner on `P2002` instead of minting a second charge for one accepted deal.

`btree_gist` is created by the migration (`CREATE EXTENSION IF NOT EXISTS btree_gist`).

---

## 7. Redis — soft seat holds (not a table)

Live seat holds are deliberately **not** rows. They are Redis keys:

|             |                                                                       |
| ----------- | --------------------------------------------------------------------- |
| key         | `seat:{showtimeId}:{seatId}`                                          |
| value       | `userId` of the holder                                                |
| TTL         | 600 s (`SEAT_HOLD_TTL_SECONDS`), restarted on every `PUT /seat-holds` |
| enumeration | `SCAN seat:{showtimeId}:*` — `KEYS` is never used                     |
| owner       | `src/modules/seats/services/seat-holds.service.ts`                    |

What that means for the schema:

- `seat_reservation` only ever holds **committed** rows — `booking_id` is
  `NOT NULL` (enforced by the DB) and the dead `expires_at` column was dropped.
- Expiry needs no sweep: the key disappears with its TTL. The every-minute
  `expireOverduePendingBookings` cron only expires pending bookings and deletes _their_
  reservations.
- The value being the holder id is what lets `GET /seats` mark your own hold as
  `idle` while everyone else's is `occupied`, and lets `POST /bookings` ignore
  its own seats when scanning for blockers.
- Redis down ⇒ `/seat-holds` answers `503`, PostgreSQL is untouched, and the
  `(showtime_id, seat_id)` unique still guarantees no double booking.
  See [`booking-api-contract.md`](booking-api-contract.md) §5.3.

---

## Maintenance

> **Rule**: schema changes go through `pnpm prisma migrate dev --name <name>` (then `pnpm prisma generate`) — never edit `schema.sql` by hand as the primary change, and update this document when adding/removing tables, FKs, uniques or status values. Constraints Prisma can't express (CHECK/EXCLUDE) are hand-added to the migration SQL and listed in §6.
