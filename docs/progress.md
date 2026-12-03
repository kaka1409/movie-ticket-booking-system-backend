# Implementation Progress

## Current status (snapshot — the log below is chronological history)

- **Modules:** 19/19 domain dirs implemented; check-in lives inside `tickets/` (Step 3 complete).
- **Tests:** 80 `*.spec.ts` / 641 unit tests green; e2e still the Hello World template.
- **Types & schema:** `strict` on (`strictPropertyInitialization` off for Nest DI); `typecheck` and `lint` clean; 46 migrations, `migrate status` reports the local database up to date.
- **Latest work:** transactional email — `integrations/mail` (`MailService` + `disabled`/`resend` transports, fail-fast env validation), `email_token` single-use tokens (verify 24 h / reset 1 h, sha256-only storage), email-verification hard gate (`login` → `403 EMAIL_NOT_VERIFIED`, pre-gate accounts backfilled `email_verified_at = created_at`), `POST /auth/{verify-email,resend-verification,forgot-password,reset-password}` (reset consumes token + rotates password + revokes all sessions in one tx), and the `email_message` outbox drained by `EmailDispatchService` (booking e-ticket enqueued inside the settle transaction, `claim_token` fencing, 8-attempt cap, renders `vi` — User has no locale column). Payment gateway port (simulated + MoMo and VNPay adapters behind `MOMO_ENABLED`/`VNPAY_ENABLED`; VNPay is redirect-based with a GET IPN), idempotency on the write routes, request-id logging and the health probes; trailer URL + avatar upload behind `MEDIA_STORAGE`; refund settlement identity (`booking`/`ticket_transfer`.`settled_payment_id`, written atomically with the settle flip), the refund outbox worker (`RefundDispatchService`, every minute, token-fenced claim → provider call → terminal state, claim-time attempt cap), real VNPay refund (`vnpay.gateway.ts` POSTs `vnp_Command=refund` to the merchant webapi with `vnp_TransactionType` 02/03 by amount comparison, response signature verified, `00`→succeeded/`94`→throw-requeue; IPN persists `vnp_transaction_no`/`vnp_transaction_date` for vnpay charges), and one-way contact support (`POST /contact` public 5/min → `contact_message` row + optional `ADMIN_NOTIFY_EMAIL` notification mail; admin `GET/PATCH /admin/contact-messages*`), and the three-bucket ticket split (`classifyTicketBucket` in `tickets/utils/ticket-obligation.util.ts`): `upcoming` = usable only (sorted by showtime start), `processing` = `GET /tickets/processing` for open money obligations (unresolved refund `pending|processing|failed` on a settlement payment the viewer paid — owned or transferred-away — or an `awaiting_payment` transfer), `past` = everything else once every obligation resolves. Summaries carry `refundStatus`/`refundAmount`/`obligation`; booking + ticket detail carry `refunds[]` across all of the booking's payments. Settlement identity is honoured per viewer arm (booking payer vs transfer recipient), never "latest successful".
- **Settlement reconciliation:** a transfer that settles while the sender's original payment cannot be identified writes a `settlement_reconciliation` row (pending) inside the settle transaction — never a guessed Refund. Two reasons: `ambiguous_settlement_identity` (several successful booking charges, no provable winner — legacy data; the winner must be established from provider records) and `settlement_payment_missing` (identity resolved to *zero* successful charges — indicates corrupted/manual data; investigate how the booking was paid before refunding). Operator flow: query `settlement_reconciliation WHERE status='pending'` (or `PaymentsRepository.getPendingSettlementReconciliations`), identify the correct historical payment from provider records, then either create the Refund manually against it or record the outcome via `resolveSettlementReconciliation(id, note)` (`pending → resolved`, audit row retained). No admin UI yet.
- **Biggest open gaps (Step 4 — production readiness):** no CI/CD, no e2e suite, real payment gateway credentials pending (MoMo/VNPay ship switched off; VNPay refunds need `vnp_transaction_no`/`vnp_transaction_date` persisted by the IPN — charges captured before that migration have no handle and will fail refund locally), forgot/change-password endpoints missing → forgot/reset-password now exist (`POST /auth/forgot-password`, `/auth/reset-password`); change-password (authenticated) still missing, admin bootstrap path undecided, refresh-token reuse detection missing.

## Step 1: DB Connection ✅ COMPLETED

- [x] Fix PrismaService to use `@prisma/client` + `PrismaPg` adapter
- [x] Create PostgreSQL database `movie_booking`
- [x] Fill `DATABASE_URL` in `.env.local`
- [x] Run `pnpm prisma migrate dev --name init` — 24 tables created
- [x] Verify with `pnpm prisma studio`

## Step 2: Database Data ✅ COMPLETED (seed removed)

> Seed scripts (`prisma/seed.ts`, `prisma/seeds/*.ts`, `migrations.seed` config, `db:seed` script) were **removed 2026-10-05** — do not recreate them; data is managed via SQL.

- **Backup**: `prisma/sql/backup.sql` - full pg_dump (schema + data, pg_dump 18.6, snapshot 2026-10-21)
- **Restore**: drop schema first (`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`), then `psql -U postgres -d <db> -f prisma\sql\backup.sql` — full steps + expected counts: [`docs/demo-runbook.md`](docs/demo-runbook.md) §3 (plain-SQL dump contains `\restrict` meta-commands, so pgAdmin Query Tool fails)
- **Demo data edits**: one-off SQL scripts live in `prisma/sql/` and are run manually in pgAdmin Query Tool
- **Showtime fill**: `prisma/sql/seed_showtimes_rolling.sql` — idempotent rolling top-up (today + 7 days, 30 rooms × 4 slots), safe to run daily as the horizon ages; its commented block 4 adds a showtime starting ~15 min from now for check-in demos

## Step 3: Code Modules — IN PROGRESS (19/19 module dirs implemented; check-in lives inside `tickets/`)

### Module Dependency Order

```
Common utilities (decorators, guards, filters)
  → Auth (1) → Movies (2) → Cinemas (3) → Showtimes (4)
                                                ↓
Bookings (8) ← Seats (5) ← Combo (6) ← Food (7)
     ↓
Payments (9) → Tickets (10) → Check-in (11, inside `tickets/`)
                     ↓
              Reviews (12) ← Wishlist (13) ← Notifications (14)
```

### 3.1 Common Utilities ✅

```
src/common/
├── cache/                     # CacheModule, CacheInvalidationService
├── constants/                 # App constants
├── decorators/
│   ├── current-user.ts          # @CurrentUser() param decorator — extract user from JWT
│   ├── roles.decorator.ts       # @Roles('ADMIN') — role check decorator
│   ├── public.ts                # @Public() — opt a route out of the global auth guard
│   └── cache.decorator.ts       # @Cache(ttl, prefix) — marks a route as cacheable
├── dto/
│   └── lang-query.dto.ts        # ?lang=en|vn (default en, unknown → 400)
├── filters/
│   ├── http-exception.filter.ts # Uniform error envelope + status → code map (validation detail surfaced from response.message, arrays joined)
│   ├── prisma-exception.filter.ts # P2002 → 409, P2025 → 404
│   └── unknown-exception.filter.ts # Catch-all 500 + logging
├── guards/
│   ├── global-auth.guard.ts     # Deny-by-default JWT validation (APP_GUARD)
│   ├── jwt-auth.guard.ts        # Bearer JWT only
│   ├── read-auth.guard.ts       # Bearer OR refreshToken cookie
│   ├── optional-read-auth.guard.ts # Bearer/cookie, no failure if absent
│   └── roles.guard.ts           # Checks @Roles() metadata (APP_GUARD)
├── interceptors/
│   ├── transform.interceptor.ts # Wrap response: { data: ... }
│   └── cache.interceptor.ts     # Read-through response cache for @Cache routes
├── middlewares/
│   └── request-id.middleware.ts  # Correlation id on every request
├── pipes/                       # Validation pipes
├── response/                    # SuccessResponse wrapper, AppException
└── utils/                       # duration, format-time, showtime-time, locale, seat-label, token-hash
```

### 3.2 Auth Module ✅

```
src/modules/auth/
├── auth.module.ts               # ConfigModule, JwtModule.registerAsync, PassportModule
├── auth.controller.ts           # POST register, login, logout, refresh (httpOnly cookie)
├── auth.service.ts              # register, login, logout, rotateRefreshToken (refresh rotation + reuse detection)
├── auth.repository.ts           # Prisma queries (user, refreshToken)
├── dto/
│   ├── register.dto.ts          # email, password, name, phone
│   └── login.dto.ts             # email, password
└── strategies/
    └── jwt.strategy.ts          # Extract + verify JWT from Bearer token (via AuthRepository)
```

> The auth response `{ accessToken, refreshToken, user }` is assembled in `auth.service.ts`; the `user` part is shaped by `users/schemas/user.response.schema.ts` (no module-local response schema).

> Guards (`GlobalAuthGuard`, `ReadAuthGuard`, `RolesGuard`) and param decorators (`@CurrentUser`, `@Roles`, `@Public`) are **not** module-local — they live in `src/common/guards` and `src/common/decorators`.

**Endpoints:**

| Method | Path                    | Auth | Description                                                             |
| ------ | ----------------------- | ---- | ----------------------------------------------------------------------- |
| POST   | `/api/v1/auth/register` | No   | Register — returns accessToken + user                                   |
| POST   | `/api/v1/auth/login`    | No   | Login — returns accessToken + user, sets httpOnly `refreshToken` cookie |
| POST   | `/api/v1/auth/refresh`  | No   | Rotate refresh cookie → new accessToken + user                          |
| POST   | `/api/v1/auth/logout`   | No   | Revoke refresh token, clear cookie                                      |

### 3.3 Movies Module ✅

```
src/modules/movies/
├── movies.module.ts
├── movies.controller.ts         # GET / (filters incl. featured=true), GET /:slug
├── movies.service.ts            # getMoviesByFilter (filterable), getMovieBySlug (with genres + cast)
├── movies.repository.ts         # Prisma queries (movies + filters)
├── interfaces/movie-view-input.interface.ts # structural input of mapMovie
├── dto/
│   └── get-movies.dto.ts        # filters + pagination (status uses the MovieStatus enum)
└── mappers/
    └── movies.mapper.ts         # movie row → response shape (+ spec)
```

**Endpoints:**

| Method | Path                   | Auth | Description                                                                                                                                                   |
| ------ | ---------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/movies`       | No   | List movies (query: status, search, genres, ratingMin, ratingMax, durationMin, durationMax, format, ageRating, releaseFrom, releaseTo, featured, page, limit) |
| GET    | `/api/v1/movies/:slug` | No   | Movie detail (includes genres, cast members)                                                                                                                  |
| GET    | `/api/v1/genres`       | No   | List active genres (movie filter options)                                                                                                                     |
| GET    | `/api/v1/formats`      | No   | List active showtime formats (movie filter options)                                                                                                           |
| GET    | `/api/v1/age-ratings`  | No   | List active age ratings (movie filter options)                                                                                                                |

> `showtime.format_id` and `movie.age_rating_id` are real FKs into `format` / `age_rating`
> (`onDelete: Restrict`); both lookups are seeded (`2D`/`IMAX`/`4DX`, `P`/`PG-13`/`R`/`NC-17`).
> `GET /movies` still **filters by name** (`?format=IMAX&ageRating=PG-13`) — the repository
> resolves the name through the relation, so the API contract is unchanged.

### 3.4 Cinemas Module ✅

```
src/modules/cinemas/
├── cinemas.module.ts
├── cinemas.controller.ts        # GET /, GET /:id
├── cinemas.service.ts           # getAllCinemas (rooms + roomCount), getCinemaById
├── cinemas.repository.ts        # Prisma queries (getCinemas, getCinemaById)
```

**Endpoints:**

| Method | Path                  | Auth | Description                      |
| ------ | --------------------- | ---- | -------------------------------- |
| GET    | `/api/v1/cinemas`     | No   | List cinemas with rooms          |
| GET    | `/api/v1/cinemas/:id` | No   | Cinema detail by ID (with rooms) |

### 3.5 Showtimes Module ✅

```
src/modules/showtimes/
├── showtimes.module.ts
├── showtimes.controller.ts      # GET /, GET /dates, GET /:id
├── showtimes.service.ts         # getShowtimesGroupedByCinema, getAvailableDatesByMovieSlug, getShowtimeById
├── showtimes.repository.ts      # slug lookup, cinema filter, distinct dates
├── interfaces/
│   ├── showtime-date-option-view.interface.ts
│   └── grouped-showtime-cinema.interface.ts
├── dto/
│   ├── get-showtimes.dto.ts     # movieSlug, date, cinemaId?
│   └── get-showtime-dates.dto.ts # movieSlug
├── schemas/
│   └── showtime.response.schema.ts
└── mappers/
    └── showtimes.mapper.ts      # showtime row → grouped response
```

**Endpoints:**

| Method | Path                      | Auth | Description                                                                        |
| ------ | ------------------------- | ---- | ---------------------------------------------------------------------------------- |
| GET    | `/api/v1/showtimes`       | No   | Showtimes for a movie + date, grouped by cinema (query: movieSlug, date, cinemaId) |
| GET    | `/api/v1/showtimes/dates` | No   | Available showtime dates for a movie (query: movieSlug)                            |
| GET    | `/api/v1/showtimes/:id`   | No   | Showtime detail by ID                                                              |

### 3.6 Seats Module ✅ IMPLEMENTED

```
src/modules/seats/
├── seats.module.ts
├── seats.repository.ts          # Prisma queries (room seats, configs, seat types, reservations)
├── keyed-mutex.ts               # Per-key async mutex (SeatHoldsService only)
├── keyed-mutex.spec.ts
├── controllers/
│   ├── seats.controller.ts      # GET / (seat map for showtime)
│   └── seat-holds.controller.ts # PUT / GET / DELETE /seat-holds
├── interfaces/                  # SeatMapCell/Row/Response, SeatHoldResponse, Sweetbox shapes
├── types/                       # SeatMapCellKind, SeatMapCellStatus
├── utils/
│   └── sweetbox-policy.util.ts  # SweetBox pair rule (pure fn, + spec)
├── services/
│   ├── seats.service.ts         # getSeatMap (rows → segments → cells, own-hold exclusion)
│   ├── seat-holds.service.ts    # Redis-backed soft hold (SET NX + KeyedMutex, 600 s TTL)
│   └── sweetbox-policy.ts       # injectable wrapper over the pure rule (holds/booking/modify)
└── dto/
    ├── get-seat-map.dto.ts      # showtimeId
    ├── upsert-seat-holds.dto.ts # showtimeId, seatIds
    └── get-seat-hold.dto.ts     # showtimeId
```

> Seat **holds** live in Redis (`seat:{showtimeId}:{seatId}` → `userId`, TTL 600 s) — see [`docs/booking-api-contract.md`](docs/booking-api-contract.md) §3.2. Redis down ⇒ every `/seat-holds*` call fails fast with 503 `SERVICE_UNAVAILABLE` (no DB fallback); the seat **map** (`GET /seats`) degrades gracefully.

**Endpoints:**

| Method | Path            | Auth | Description                                                                                                                                              |
| ------ | --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/seats` | No   | Seat map for showtime (rows → segments → seats with idle/occupied status; `seatPrices`, `maxSeatsPerBooking`, `holdTtlSeconds` embedded — contract §4.1) |

### 3.7 Combo Module ✅ IMPLEMENTED

```
src/modules/combo/
├── combo.module.ts
├── combo.controller.ts          # GET /
├── combo.service.ts             # getAllCombos
├── combo.repository.ts          # Prisma queries
└── schemas/
    └── combo.response.schema.ts
```

**Endpoints:**

| Method | Path             | Auth | Description |
| ------ | ---------------- | ---- | ----------- |
| GET    | `/api/v1/combos` | No   | List combos |

### 3.8 Food Module ✅ IMPLEMENTED

```
src/modules/food/
├── food.module.ts
├── food.controller.ts           # GET /items, GET /categories
├── food.service.ts              # getAllFoodItems, getAllFoodCategories
├── food.repository.ts           # Prisma queries
├── dto/
│   └── get-food-items.dto.ts    # category, lang
└── schemas/
    └── food.response.schema.ts
```

**Endpoints:**

| Method | Path                      | Auth | Description                       |
| ------ | ------------------------- | ---- | --------------------------------- |
| GET    | `/api/v1/food-items`      | No   | List food items (query: category) |
| GET    | `/api/v1/food-categories` | No   | List food categories with labels  |

### 3.9 Bookings Module ✅ IMPLEMENTED

```
src/modules/bookings/
├── bookings.module.ts
├── bookings.controller.ts       # POST /, GET /:id
├── bookings.service.ts          # createBooking, getBookingDetail, expireOverduePendingBookings
├── bookings.repository.ts       # Prisma queries (booking tx + expiry sweep)
├── interfaces/
│   └── booking-detail.interface.ts # aggregate detail shape (also extended by TicketDetail)
├── dto/
│   ├── create-booking.dto.ts    # showtimeId, seatIds, contact, combos?, foods?
│   ├── contact.dto.ts
│   ├── combo-selection.dto.ts
│   └── food-selection.dto.ts
└── mappers/
    └── booking-detail.mapper.ts # aggregate booking detail (+ BOOKING_DETAIL_INCLUDE, spec)
```

**Endpoints:**

| Method             | Path                   | Auth                      | Description                                                                                                                        |
| ------------------ | ---------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| POST               | `/api/v1/bookings`     | JWT                       | Create booking (showtimeId, seatIds, contact, combos?, foods?, paymentMethod) — single transaction, server pricing — contract §4.9 |
| GET                | `/api/v1/bookings/:id` | JWT **or** refresh cookie | Booking detail (contract §4.11)                                                                                                    |
| PUT / GET / DELETE | `/api/v1/seat-holds`   | JWT                       | Soft seat hold upsert / read / release with TTL (contract §4.6–4.8)                                                                |

### 3.10 Payments Module ✅ IMPLEMENTED

```
src/modules/payments/
├── payments.module.ts
├── payments.repository.ts        # Prisma queries (booking + payment + refund rows, catalog, capture/claim)
├── controllers/
│   ├── payments-ipn.controller.ts    # POST + GET /ipn/:provider — public, unthrottled (POST raw 204, GET VNPay ack; registered FIRST)
│   ├── payments.controller.ts        # POST /:bookingId/create | simulate | sync | pay, GET /:bookingId/intent, POST/GET /transfers/:transferId/*
│   └── payment-methods.controller.ts # GET /payment-methods — reads the payment_method table
├── gateways/
│   ├── simulated.gateway.ts      # demo adapter: MoMo-shaped signed IPN, queryStatus = null
│   ├── momo.gateway.ts           # MoMo AIOv2: create / verifyIpn / queryStatus / refund (MOMO_ENABLED=false)
│   ├── vnpay.gateway.ts          # VNPay redirect: signed vpcpay URL + GET-IPN verify + refund via the
│   │                             # merchant webapi (VNPAY_ENABLED=false; refund needs the persisted
│   │                             # vnp_transaction_no/vnp_transaction_date — pre-migration charges
│   │                             # have no handle and cannot be refunded)
│   └── gateway.registry.ts       # getGateway/getProvider (credentials) vs isEnabled/forMethod (sales switch)
├── interfaces/                   # PaymentGateway, CreateGatewayPaymentInput, GatewayIpn/Status/Refund,
│                                 # PaymentIntent(+Source), PaymentOutcome, PayResult, Simulated* shapes
├── types/                        # PaymentProviderId, PaymentGatewayMode, GatewayPayment, GatewayIpnOutcome,
│                                 # PaymentIntentKind, PaymentSettlement, MomoSignatureTarget, SimulatedOutcome
├── utils/
│   ├── momo-signature.util.ts    # one immutable signed-field order per MoMo surface + HMAC helpers (+ spec)
│   ├── momo-result-code.util.ts  # MoMo result code → fail reason / tri-state IPN outcome
│   ├── vnpay-signature.util.ts   # sorted-param HMAC-SHA512 checksum (+ spec, golden vector)
│   ├── vnpay-result-code.util.ts # vnp_ResponseCode/TransactionStatus → fail reason / tri-state outcome
│   ├── vnpay-time.util.ts        # yyyyMMddHHmmss GMT+7 ⇄ Date (+ spec)
│   └── simulated-result-code.util.ts # demo adapter's result code → fail reason
├── errors/                       # GatewaySignatureError, GatewayNotConfiguredError, NotPayableError
├── mappers/payment-intent.mapper.ts
├── services/
│   ├── payments.service.ts       # payBooking (legacy 50/50 simulation, single-settle + replay)
│   ├── payment-intent.service.ts # createIntent / createTransferIntent (tx → provider call → conditional attach), getIntent / getTransferIntent
│   └── payment-ipn.service.ts    # handleIpn / simulate / sync — capture+settle in ONE transaction (branches on payment.kind)
└── dto/                          # create-payment-intent, simulate-payment, pay
```

**Endpoints:**

| Method | Path                                   | Auth      | Description                                                                                    |
| ------ | -------------------------------------- | --------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/payment-methods`              | No        | Catalog from the `payment_method` table + computed `enabled`, envelope `meta.demo` — contract §4.5 |
| POST   | `/api/v1/payments/:bookingId/create`   | JWT       | Open an intent (QR the app renders itself; `Idempotency-Key` supported) — contract §4.12       |
| GET    | `/api/v1/payments/:bookingId/intent`   | JWT       | Live intent, else the newest attempt — contract §4.13                                          |
| POST   | `/api/v1/payments/:bookingId/simulate` | JWT       | **demo only** — sign an IPN for the open intent and run the real webhook path — contract §4.14 |
| POST   | `/api/v1/payments/:bookingId/sync`     | JWT       | Reconcile with the provider (lost webhook) — contract §4.15                                    |
| POST   | `/api/v1/payments/ipn/:provider`       | signature | Provider webhook → capture → settle or refund → `204` (no envelope) — contract §4.16           |
| POST   | `/api/v1/payments/:bookingId/pay`      | JWT       | **Legacy** 50/50 server simulation — contract §4.10                                            |
| POST   | `/api/v1/payments/transfers/:transferId/create`   | JWT | Open the recipient's charge for an accepted transfer (`kind='transfer'`, `expiresAt` pinned to the deal's deadline) — contract §7.4 |
| GET    | `/api/v1/payments/transfers/:transferId/intent`   | JWT | Current transfer intent, `404` when none was ever opened — contract §7.4                       |
| POST   | `/api/v1/payments/transfers/:transferId/simulate` | JWT | **demo only** — signed IPN for the transfer attempt through the real webhook path — contract §7.4 |
| POST   | `/api/v1/payments/transfers/:transferId/sync`     | JWT | Reconcile the transfer attempt with the provider — contract §7.4                               |

**Catalog vs. adapter.** `GET /payment-methods` reads the `payment_method` table (order, `name_en`/`name_vi`, `description_en`/`description_vi`, `is_active`) — the display list is data, never a code constant. `enabled` is recomputed per request as `row.isActive && gatewayRegistry.isEnabled(row.id)`, so a row can only ever be listed/removed from sale; it can never conjure an adapter. `PAYMENT_GATEWAY_MODE=simulated` sells exactly one method (`simulated`) and reports `meta.demo: true`; a disabled row stays in the payload because the app renders it as "coming soon".

**Transfer charges.** A transfer payment is an ordinary attempt with `kind = 'transfer'` and `transfer_id` set; `booking_id` still points at the ticket's original order, which is how the sender's refund is routed. `PaymentIntentService.createTransferIntent` is get-or-create (the accept itself opens no charge), pins `expires_at` to `transfer.payment_expires_at` so a retry never extends the window, and relies on the partial unique index `payment_one_pending_transfer_intent` to replay a create race. `PaymentIpnService.captureCharge` branches on `kind`: settle (claim the deal → move `ownerId` → rotate the QR once → refund the sender's original payment with `reason: transfer_settlement`), or refund the recipient when the deal already closed (`payment_after_expiry` / `duplicate_payment`).

### 3.11 Tickets Module ✅ IMPLEMENTED

```
src/modules/tickets/
├── tickets.module.ts
├── tickets.repository.ts          # Prisma queries + withTransaction for transfer/modify/refund writes
├── controllers/
│   ├── tickets.controller.ts      # upcoming/past/detail/transfer/modify/cancel
│   ├── checkin.controller.ts      # gate: POST /admin/tickets/check-in (ADMIN only)
│   └── admin-tickets.controller.ts # admin ticket table/detail/check-in-by-id/cancel
├── interfaces/                    # TicketDetail, TicketSummary, TicketPage<T>, TicketTransferParty,
│                                  # CheckinResult, ModifyResult, CancelResult, QrPayload
├── types/ticket-mutation-action.type.ts
├── utils/
│   ├── ticket-mutation-window.util.ts   # two-hour-before-start cutoff (+ spec)
│   └── seat-type-mix.util.ts            # same-multiset seat types → paid prices (+ spec)
├── dto/
│   ├── create-transfer.dto.ts
│   ├── modify-ticket.dto.ts       # flat { newShowtimeId?, newSeatIds? }
│   ├── checkin.dto.ts             # { payload } — raw QR content
│   └── get-tickets.dto.ts         # page/limit (+ lang for uniformity)
├── schemas/
│   ├── transfer.response.schema.ts
│   ├── checkin.response.schema.ts
│   └── eligible-showtime.response.schema.ts
├── mappers/
│   ├── ticket.mapper.ts           # row → response shaping
│   └── checkin.mapper.ts          # gate row → staff-facing response
└── services/
    ├── tickets.service.ts         # listing + detail + ownership (owner-or-404) + expiry cron
    ├── ticket-qr.service.ts       # QR payload sign/verify
    ├── ticket-checkin.service.ts  # gate decisions + race-safe active → used write
    ├── ticket-transfer.service.ts # create/cancel/accept/decline transfers
    ├── ticket-modify.service.ts   # same-price showtime/seat change (delta = 0)
    └── ticket-refund.service.ts   # cancel + refund path
```

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie — not JWT-only). Ownership enforced owner-or-404 on every path. Ticket detail is the one exception to owner-only: two more viewers may read it — the recipient of the ticket's open transfer (`viewerRole: "recipient"`), because they need movie/seats/price to decide, and the **sender of a settled** transfer (`viewerRole: "sender"`, `transferredAway: {id, recipient, amount, transferredAt}`), because the ticket they gave away must stay openable from their history. The QR credential is issued only for a usable ticket (owner + `active` + not revoked): a recipient or a settled sender never gets it, and neither does a used/expired/refunded ticket or one whose QR an open transfer revoked (`qrToken: null`, no `qrCode`) — no dead QR is ever rendered. The owner view embeds `pendingTransfer` (`{id, status, recipientId, recipient, amount, paymentExpiresAt, createdAt}`), the recipient view embeds `incomingTransfer` (`{id, status, sender, amount, paymentExpiresAt, createdAt}` — only when the viewer is that row's `recipientId`, so the current holder's new deal never leaks to the previous sender); both are `null` unless a deal is `pending` or `awaiting_payment`. List rows (`/upcoming`, `/past`) embed `pendingTransfer: {id, recipientName} | null` (a transfer-in-flight pill, no second request) and `transfer: {direction: "sent" | "received", counterpartyName} | null` (settled-transfer provenance for the card). The past listing is **not** owner-only: it also returns the tickets the viewer transferred away (accepted transfer with `senderId = viewer`), so a ticket that left the account still shows in that account's history — while `/upcoming` stays the owned set.

A transfer trades the **whole ticket** — there is no seat subset and no snack flag. `ticket_transfer.amount` freezes the booking total (seats + snacks) when the offer opens, and the invariant is recipient pays exactly that, sender is refunded exactly that. Ownership moves only when the recipient's charge captures, so an accepted-but-unpaid deal leaves the ticket (and its QR) with the sender. One **open** transfer per ticket is enforced **in the database** (partial unique index `ticket_transfer_one_open_per_ticket` over `status IN ('pending','awaiting_payment')`, raw SQL — see [`database.md`](database.md) §6): the service pre-checks, and a lost race surfaces as `P2002` → mapped back to the same 409 `CONFLICT` ("This ticket already has a pending transfer").

**Endpoints:**

| Method | Path                                            | Auth                   | Description                                                  |
| ------ | ----------------------------------------------- | ---------------------- | ------------------------------------------------------------ |
| GET    | `/api/v1/tickets/upcoming`                      | Bearer/cookie          | Upcoming tickets for current user                            |
| GET    | `/api/v1/tickets/past`                          | Bearer/cookie          | Past tickets for current user                                |
| GET    | `/api/v1/tickets/:id`                           | Bearer/cookie          | Ticket detail + QR (owner, open-transfer recipient, or settled sender) |
| GET    | `/api/v1/tickets/:id/modify/eligible-showtimes` | Bearer/cookie          | Same-movie, same-cinema candidates (+ `requiresSeatSelection`) |
| POST   | `/api/v1/tickets/:id/transfer`                  | Bearer/cookie          | Open a whole-ticket offer (`{recipientEmail}`)                |
| DELETE | `/api/v1/tickets/:id/transfer`                  | Bearer/cookie          | Withdraw it (`409 TRANSFER_PAYMENT_IN_PROGRESS` while paying) |
| POST   | `/api/v1/tickets/transfers/:transferId/accept`  | Bearer/cookie          | Recipient accepts → `awaiting_payment` + 15-min window        |
| POST   | `/api/v1/tickets/transfers/:transferId/decline` | Bearer/cookie          | Recipient declines (expires a live attempt)                  |
| PATCH  | `/api/v1/tickets/:id/modify`                    | Bearer/cookie          | Same-price change: showtime and/or seat swap (delta = 0)     |
| POST   | `/api/v1/tickets/:id/cancel`                    | Bearer/cookie          | Cancel ticket + initiate refund                              |
| POST   | `/api/v1/admin/tickets/check-in`                | Bearer JWT (**ADMIN**) | Gate scan: verify the QR payload, mark the ticket `used`     |

**Status lifecycle:** `active → used` (check-in, only while `start ≤ now ≤ end`), `active → expired` (minute cron sweep after the showtime end), `active → refunded` (cancel/refund). `expired` is **persisted**, never derived by clients. `cancelled` still exists in the enum but no code path writes it (refunds use `refunded`) — do not rely on it.

**Transfer lifecycle:** `pending → awaiting_payment` is the recipient accepting (their 15-minute payment window opens), `awaiting_payment → accepted` is the money landing, `declined`/`cancelled` are human decisions and `expired` is the system closing a deal nobody finished. The accept window is the **same two-hour-before-start cutoff** as modify/cancel (`requireModificationWindow`), enforced again at accept time; the payment window is `TRANSFER_PAYMENT_WINDOW_SECONDS` (900 s) from the accept. `TicketTransferService.expireLapsedTransfers` (`@Cron(EVERY_MINUTE)`) closes both a lapsed offer and a lapsed payment window (`→ expired`, live attempt `→ expired`), re-arms the ticket's QR (`revokedAt = NULL`) and notifies both parties. The wire only ever exposes the two open states; `accepted` is shown through the ticket's provenance fields, and `expired`/`declined`/`cancelled` are invisible.

**Money path:** capture is the only place ownership moves (`Ticket.ownerId = recipient`, `qrToken` rotated **once**, deal `→ accepted`) and it opens the sender's refund (`Refund { amount = transfer.amount, reason: transfer_settlement }`) in the same transaction. Money that arrives after the deal closed is always refunded to the recipient, never settled. The recipient's checkout confirms settlement with `GET /tickets/:id` (`viewerRole === "owner"`), because a captured charge alone cannot say whether the deal settled or was refunded.

**Modification policy (delta = 0 only):** a modify may move the ticket to another showtime of the same movie **inside the same cinema**, and/or swap seats with the **same seat-type multiset**, so the amount paid never changes. Everything else answers `409 MODIFICATION_REQUIRES_PAYMENT` and points at cancel + rebook — top-up/refund rails do not exist yet, and a fabricated payment row is worse than a refusal. Prices come from the paid `BookingSeat` snapshot, never from today's `SeatType.basePrice`, so an admin price edit cannot silently reprice an existing ticket; a same-room showtime move does not touch `BookingSeat` or `Booking.totalPrice` at all. One change per ticket is enforced by the unique `ticket_modification.ticket_id` (audit row inserted **first** in the transaction, so a concurrent second change rolls back → `409 MODIFICATION_LIMIT_REACHED`); the ticket's `qrToken` is rotated in the same transaction.

### 3.12 Check-in ⊆ Tickets Module ✅ IMPLEMENTED

Check-in lives inside `tickets/` (no separate `checkin/` module dir) because it reads and writes the ticket entitlement the module already owns.

```
src/modules/tickets/
├── controllers/checkin.controller.ts # @Controller('admin/tickets') + @Post('check-in') + @Roles('ADMIN')
├── dto/checkin.dto.ts             # { payload: string } — opaque `ticketId.qrToken.signature`
├── services/ticket-checkin.service.ts
├── mappers/checkin.mapper.ts      # CHECKIN_INCLUDE + toCheckinResult
└── schemas/checkin.response.schema.ts
```

**QR payload design** (already used by the FE `QRCode`): `ticketId.qrToken.signature`, HMAC-SHA256 with `TICKET_QR_SECRET` — signed/verified by `TicketQrService` (`signQrPayload` / `verifyQrScanPayload`), not a JWT.

**Decision order** (`TicketCheckinService.checkIn`):

1. Verify the signature (`INVALID_QR` 400 on failure)
2. Load the ticket (`404` when unknown) and timing-safe-compare the stored `qrToken`
3. Booking must be `paid` (`INVALID_STATE` 409)
4. Ticket must be `active` and not revoked → else `TICKET_ALREADY_USED` / `TICKET_EXPIRED` / `TICKET_NOT_ACTIVE` (409)
5. `now` must satisfy `showtimeStart ≤ now ≤ showtimeEnd` → `CHECKIN_NOT_OPEN` (before) / `TICKET_EXPIRED` (after, even before the sweep catches it)
6. Single conditional write: `updateMany({ where: { id, status: 'active', revokedAt: null } })` → `count === 0` means another scanner (or the sweep) won the race; re-read and report the real status

**Expiry sweep:** `TicketsService.expireOverdueTickets` (`@Cron(EVERY_MINUTE)`) flips `active → expired` once `showtimeEnd` passed. The same pass closes every transfer still open on those tickets (`pending` / `awaiting_payment` → `expired`) inside **one** transaction, so an expired ticket never keeps a live transfer. Check-in has its own window guard, so the ≤1 minute sweep lag never lets a late scan through; classic cancel/refund/modify are unaffected because their mutation window closes 2 hours before the start.

**Lapsed-transfer sweep:** `TicketTransferService.expireLapsedTransfers` (`@Cron(EVERY_MINUTE)`) handles both deadlines: a `pending` offer past `showtimeStart − 2 h` (it can never be accepted — `MODIFICATION_NOT_ALLOWED` — yet it keeps the sender's QR revoked, i.e. the owner cannot check in, since `markTicketUsed` requires `revokedAt: null`), and an `awaiting_payment` deal past its `payment_expires_at`. It reads the open transfers (`getOpenTransfers`, no date pre-filter — the set is tiny and `ticket_transfer_one_open_per_ticket` covers it) and per row runs one transaction: conditional `status → expired` (`count === 0` ⇒ a concurrent accept/decline/capture won, back off), expire its still-`pending` attempt, then `clearTicketRevokeIfNoOpenTransfer` (guarded with `transfers: { none: { status: { in: OPEN_TRANSFER_STATUSES } } }` so a _newer_ transfer's revoke is never wiped). Notifications (`transfer_expired` for the sender, `transfer_offer_expired` for the recipient — the same pair for both deadlines) go out after commit.

**Reminder sweep:** `TicketsService.sendShowtimeReminders` (`@Cron(EVERY_MINUTE)`) sends one `showtime_reminder` per ticket 12 h (`SHOWTIME_REMINDER_LEAD_HOURS`) before its showtime. `ticket.reminder_sent_at` is claimed with a conditional `updateMany` **before** publishing (at-most-once: an instance or tick that loses the claim stays silent, and a lost delivery is deliberately not retried). Skipped: a showtime that already started, a ticket bought inside the window (`issued_at > start − 12 h`), a non-`active` ticket, and a ticket with an open transfer (`revokedAt != null` — its QR is frozen and the current owner cannot use it). The `showtime.date` pre-filter is widened by one day because the column is cinema wall clock while the window is a real instant.

**Endpoints:**

| Method | Path                       | Auth                           | Description                                                                  |
| ------ | -------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| POST   | `/api/v1/admin/tickets/check-in`        | Bearer JWT + `@Roles('ADMIN')` | Scanner posts the raw QR payload → verify → `active → used` → staff response |
| POST   | `/api/v1/admin/tickets/:id/check-in`    | Bearer JWT + `@Roles('ADMIN')` | Manual check-in by ticket id — same gates, no QR signature    |
| POST   | `/api/v1/admin/tickets/:id/cancel`      | Bearer JWT + `@Roles('ADMIN')` | Staff cancel → `admin_cancelled` refund (skips owner/window)  |
| GET    | `/api/v1/admin/tickets`                 | Bearer/cookie (ADMIN)         | Admin ticket table — status/date/ownerSearch, paginated       |
| GET    | `/api/v1/admin/tickets/:id`             | Bearer/cookie (ADMIN)         | Admin ticket detail — owner + booking + transfers, no QR      |

**Error Cases:**

| Case                                | Status | Code                  |
| ----------------------------------- | ------ | --------------------- |
| Bad/forged signature                | 400    | `INVALID_QR`          |
| Unknown ticket                      | 404    | `NOT_FOUND`           |
| Booking not paid                    | 409    | `INVALID_STATE`       |
| Already used                        | 409    | `TICKET_ALREADY_USED` |
| Showtime ended (or already expired) | 409    | `TICKET_EXPIRED`      |
| Before showtime start               | 409    | `CHECKIN_NOT_OPEN`    |
| Refunded / cancelled / revoked      | 409    | `TICKET_NOT_ACTIVE`   |

### 3.13 Reviews Module ✅

```
src/modules/reviews/
├── reviews.module.ts
├── reviews.controller.ts        # GET /, GET /filters, GET /me, GET /votes, GET /deleted, POST /, PUT|DELETE /:reviewId/vote, PATCH /:reviewId, PATCH /:reviewId/restore, DELETE /:reviewId
├── reviews.service.ts           # CRUD + votes + filters + 10-bucket rating summary (1–10) + my-reviews + syncs movie.rating
├── reviews.repository.ts        # Prisma queries (countByMovie, getRatingSummary, setReviewVote, refreshVoteCounts, ...)
├── types/review-sort.type.ts    # REVIEW_SORT_OPTIONS + ReviewSort
├── interfaces/review-vote-state.interface.ts
├── dto/
│   ├── get-reviews.dto.ts       # movieSlug, sort, pagination, lang
│   ├── get-my-reviews.dto.ts    # skip, limit, sort, lang (user from auth)
│   ├── get-review-votes.dto.ts  # movieSlug
│   ├── create-review.dto.ts     # movieSlug, rating (int 1–10), comment
│   ├── create-review-vote.dto.ts # value (up | down)
│   └── update-review.dto.ts     # rating?, comment?
└── schemas/
    ├── review.response.schema.ts       # public review shape (+ vote counts) (+ spec)
    └── my-review.response.schema.ts    # own review + movie card (+ spec)
```

**Endpoints:**

| Method | Path                             | Auth          | Description                                                                               |
| ------ | -------------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| GET    | `/api/v1/reviews`                | No            | Paginated reviews for a movie + rating summary (query: movieSlug, sort, pagination, lang) |
| GET    | `/api/v1/reviews/filters`        | No            | List review filter options (recent, helpful, highest, lowest)                              |
| GET    | `/api/v1/reviews/me`             | Bearer/cookie | Current user's reviews with movie cards (query: skip, limit, sort, lang)                  |
| GET    | `/api/v1/reviews/votes`          | Bearer/cookie | The caller's own votes on one movie (query: movieSlug)                                    |
| POST   | `/api/v1/reviews`                | JWT           | Create review (movieSlug, rating, comment)                                                |
| PUT    | `/api/v1/reviews/:reviewId/vote` | JWT           | Set the caller's vote (`value`: up \| down; switch overwrites; `403 SELF_VOTE`)            |
| DELETE | `/api/v1/reviews/:reviewId/vote` | JWT           | Clear the caller's vote (idempotent)                                                      |
| PATCH  | `/api/v1/reviews/:reviewId`      | JWT           | Update own review                                                                         |
| DELETE | `/api/v1/reviews/:reviewId`      | JWT           | Delete own review (ADMIN on another's = soft delete)                                      |

### 3.14 Wishlist Module ✅ IMPLEMENTED

```
src/modules/wishlist/
├── wishlist.module.ts
├── wishlist.controller.ts       # GET /, POST /:movieId, DELETE /:movieId (@Public() + ReadAuthGuard)
├── wishlist.service.ts          # getWishlist, addToWishlist, removeFromWishlist
├── wishlist.repository.ts       # Prisma queries (composite-key entry)
└── schemas/
    └── wishlist.response.schema.ts       # entry + movie card payload (status included)
```

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie — not JWT-only), always user-scoped (no 403 path). `GET /` returns newest-first items shaped by `makeWishlistItemSchema(lang)`; duplicate POST → 409 `ALREADY_WISHLISTED` (P2002); unknown movie → 404.

**Endpoints:**

| Method | Path                        | Auth          | Description                                            |
| ------ | --------------------------- | ------------- | ------------------------------------------------------ |
| GET    | `/api/v1/wishlist`          | Bearer/cookie | Current user's wishlist with movie cards (query: lang) |
| POST   | `/api/v1/wishlist/:movieId` | Bearer/cookie | Add movie to wishlist                                  |
| DELETE | `/api/v1/wishlist/:movieId` | Bearer/cookie | Remove movie from wishlist                             |

### 3.15 Notifications Module ✅ IMPLEMENTED

```
src/modules/notifications/
├── notifications.module.ts
├── notifications.controller.ts  # GET /, PATCH /read-all, PATCH /:id/read (@Public() + ReadAuthGuard)
├── notifications.service.ts     # getNotifications, markRead/markAllRead + notify* producers (never throws)
├── notifications.repository.ts  # inbox queries + display-data lookups (user name, movie title)
├── notifications.gateway.ts     # push-only Socket.IO gateway (ZERO @SubscribeMessage)
├── constants.ts                 # NOTIFICATION_EVENT + NOTIFICATION_PUBLISHER (DI token)
├── interfaces/
│   ├── notification-publisher.interface.ts  # REST ↔ realtime seam
│   ├── notification-params.interface.ts
│   └── notification-content.interface.ts
├── types/
│   ├── notification-type.type.ts  # NOTIFICATION_TYPES + NotificationType
│   └── notification-code.type.ts  # NOTIFICATION_CODES + NotificationCode
├── utils/templates.util.ts      # notice codes → locale-aware renderers (`renderNotice(code, params, lang)` + spec)
├── utils/showtime-text.util.ts  # ISO instant → cinema-zone text per locale (reminder / reschedule) + spec
├── dto/
│   └── get-notifications.dto.ts # lang (en|vn) + page (≥1) + limit (1–50)
└── schemas/
    └── notification.response.schema.ts   # `makeNotificationResponseSchema(lang)` — coded row or stored-text fallback (+ spec)
```

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie), user-scoped with owner-or-404 on `:id`. **REST is the source of truth**; the gateway is an additive push layer. Producers live in `payments.service` / `payment-ipn.service` / `bookings.service` / `tickets.service` (reminder cron) / `ticket-modify.service` / `ticket-transfer.service` / `ticket-refund.service` / `reviews.service`, emit **after** the DB transaction commits (fire-and-forget via `void`), pass **IDs only**, and let the repository resolve display data (name/movie title) into `params` while `utils/templates.util.ts` renders the text. A row stores a stable `code` + `params` and the canonical English render; `GET /notifications?lang=` re-renders the text in the requested locale, and a row with no usable code falls back to its stored text. The socket payload is always canonical English (a socket carries no locale) — the client re-reads the REST inbox after a push. The gateway has no message handlers, so global guards/interceptors/filters never run on the socket context — auth is resolved once in `handleConnection` (`handshake.auth.token` → `JwtService.verify` → room `user:<id>`, else `disconnect`). Cross-instance fan-out uses a Redis pub/sub adapter (`RedisIoAdapter` in `main.ts`).

**16 notice codes** (full table: `api-contract.md` §10): `payment_success`, `payment_failed`, `transfer_received`, `transfer_awaiting_payment`, `transfer_accepted`, `transfer_payment_success`, `transfer_declined`, `transfer_cancelled`, `transfer_expired`, `transfer_offer_expired`, `ticket_cancelled`, `booking_expired`, `ticket_modified`, `showtime_reminder`, `review_removed`, `review_restored`. A producer is silent whenever the conditional write that decided the state matched 0 rows, so a replayed webhook or a lost sweep race cannot double-notify.

**Endpoints:**

| Method | Path                              | Auth               | Description                                                     |
| ------ | --------------------------------- | ------------------ | --------------------------------------------------------------- |
| GET    | `/api/v1/notifications`           | Bearer/cookie      | Inbox (newest first) + `unreadCount` (query: lang, page, limit) |
| PATCH  | `/api/v1/notifications/read-all`  | Bearer/cookie      | Mark all read → `{ updated }`                                   |
| PATCH  | `/api/v1/notifications/:id/read`  | Bearer/cookie      | Mark one read (owner-or-404)                                    |
| WS     | `/socket.io` (`notification:new`) | token in handshake | Push new notification to the owner's room                       |

### 3.16 Users Module ✅

```
src/modules/users/
├── users.module.ts
├── users.controller.ts          # GET /, GET /search, PATCH / (JwtAuthGuard, prefix "user")
├── users.service.ts             # getUserById, updateUserById, getRecipientByEmail
├── users.repository.ts          # Prisma queries
├── dto/
│   ├── update-user.dto.ts
│   └── search-user.dto.ts        # exact-email transfer recipient lookup
└── schemas/
    ├── user.response.schema.ts
    └── recipient.response.schema.ts
```

**Endpoints:**

| Method | Path                  | Auth          | Description                                                                                   |
| ------ | --------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/user`        | JWT           | Get current user profile                                                                      |
| PATCH  | `/api/v1/user`        | JWT           | Update current user profile                                                                   |
| GET    | `/api/v1/user/search` | Bearer/cookie | Transfer recipient lookup by exact email (query: email; owner-or-404 — unknown email or self) |

## Step 4: Production Readiness — PENDING

> **Audit: 2026-10-02, re-checked 2026-10-10** — ticks reflect actual code state (34/61).
> Tags: `[now]` = do now, low effort · `[blocked]` = waiting on modules not yet written · `[before deploy]` = before deploy/demo · `[prod only]` = real production only

### Level 1 — Foundation

- [x] NestJS modular architecture
- [ ] TypeScript strict — _missing `"strict": true`; `noImplicitAny: false` and `strictBindCallApply: false` are explicitly disabled_ `[now]`
- [x] pnpm
- [x] Environment configuration — _`@nestjs/config` loads `.env.local`; every variable validated by zod in `env.validation.ts` (bad env fails boot); `.env.example` committed_
- [x] Prisma
- [x] PostgreSQL
- [x] DTO validation — _global `ValidationPipe({ whitelist, transform })`_
- [x] Global exception handling — _three-filter chain: `HttpExceptionFilter` (envelope + status → code map, 5xx/429 logged), `PrismaExceptionFilter` (P2002 → 409 `CONFLICT`/`EMAIL_EXISTS`, P2025 → 404, unknown codes logged), `UnknownExceptionFilter` (catch-all 500 + logging)_
- [x] Swagger
- [x] ESLint
- [x] Prettier

### Level 2 — Security

- [x] Authentication — _JWT access + refresh rotation (DB table, revoked flag, daily cleanup cron)_
- [x] Authorization — _`GlobalAuthGuard` registered as `APP_GUARD`: deny-by-default JWT; `@Public()` opts a route out_
- [x] RBAC — _`RolesGuard` + `@Roles()` are wired as `APP_GUARD`; the gate endpoint `POST /admin/tickets/check-in` is an `@Roles('ADMIN')` route_
- [x] Resource ownership — _reviews enforced via `getOwnedReview()`, users self-only via `@CurrentUser()`, bookings ownership enforced (foreign id → 404); tickets owner-scoped (`getTicketsByOwnerId`) + owner-or-404 on detail paths_
- [x] Password hashing — _bcrypt, 10 rounds_
- [x] JWT security — _secret/expiry from env, httpOnly+secure+sameSite cookie, rotation + revoke; refresh token still stored plaintext in DB_
- [x] CORS — _allowlist from `CORS_ORIGINS` (comma-separated env), `credentials: true`_
- [x] Helmet — _enabled in `main.ts` (CSP relaxed only so Swagger UI renders)_
- [x] Rate limiting — _global `ThrottlerGuard` (`APP_GUARD`, 100 req/60 s/IP) plus `@Throttle` on `login`/`register`/`refresh`_
- [x] Input validation — _global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` → unknown fields are a 400_
- [ ] Secret management — _demo creds `admin@primseat.com`/`password123` live in DB + `prisma/sql/backup.sql`; `REFRESH_TOKEN_SECRET` is dead config_ `[now]`
- [x] Swagger env-gate — _`/docs` gated in `main.ts` (`ENABLE_SWAGGER=true` to force, default off in production)_
- [ ] Real payment gateway — _P1–P4 implemented: gateway port + registry (`PAYMENT_GATEWAY_MODE=simulated|sandbox|live`), `simulated` adapter that signs MoMo-shaped IPNs, intent per attempt (`POST /payments/:bookingId/create`), webhook `POST /payments/ipn/:provider` (signature → amount guard → capture+settle in one transaction → ticket, or a refund row when the order closed / was already paid), `/simulate` + `/sync` for demos and reconciliation, and a **full MoMo AIOv2 adapter** (`gateways/momo.gateway.ts` + `utils/momo-signature.util.ts`: create / verifyIpn / queryStatus / refund, per-endpoint signature templates, create-response signature verified, tri-state `success|failure|pending` outcome). Ships **switched off** — `MOMO_ENABLED=false`, so `GET /payment-methods` reports `momo.enabled: false` while webhooks and `/sync` still resolve the adapter for charges opened earlier. Still missing: sandbox credentials + provider IP allowlist (portal 403), refund execution (rows are an outbox), refund/payout IPN, VNPay_ `[blocked: provider credentials]`
- [ ] Auth completeness — _no forgot-password / change-password endpoints (`PATCH /user` covers fullname/phone/dob only); a forgotten password means a permanently locked account_ `[now]`
- [ ] Admin bootstrap — _register only creates `USER` (`role` defaults to `"USER"`, no API path to `ADMIN`); seeds are removed, so a fresh prod DB has no admin and no content-management path — decide: admin CRUD phase or a documented SQL bootstrap_ `[now]`
- [ ] Refresh-token reuse detection — _rotation + revoked-check exist, but presenting an already-revoked token only throws instead of revoking the token family/session_ `[now]`
- [x] Trust proxy — _`TRUST_PROXY=true` sets `express trust proxy`; default off_
- [ ] HTTPS required in production — _`COOKIE_SECURE` is env-driven (default `true`) so login breaks over plain HTTP: prod must terminate TLS, and `COOKIE_SECURE=false` is only for LAN/HTTP testing_ `[before deploy]`

### Level 3 — Reliability

- [x] Database transactions — _interactive `$transaction` in booking create + seat holds; the booking expiry sweep closes one candidate per transaction (conditional flip, so a booking paid in the same tick is never expired); the transfer-expiry sweep is per row too_
- [x] Unique constraints — _email, slug, seat, payment, review, refresh token — comprehensive_
- [x] Concurrency control - _`SeatReservation` with `@@unique([showtimeId, seatId])` is the live-availability arbiter; `BookingSeat` stays history with no extra unique. Race on insert → P2002 → 409 `SEAT_TAKEN` - see `docs/booking-api-contract.md` §3/§5. Transfer creation has its own in-DB arbiter, the partial unique index `ticket_transfer_one_open_per_ticket` (raw SQL; [`database.md`](database.md) §6) → P2002 → 409 `CONFLICT` (api-contract §7), and the transfer's charge has `payment_one_pending_transfer_intent`. Payment settle is single-shot (`claimPendingPayment` + `settlePendingBooking`, both conditional): a double submit replays the settled result instead of hitting the ticket unique_
- [x] Idempotency — _`Idempotency-Key` header on `POST /bookings`, `POST /payments/:bookingId/create`, `POST /tickets/:id/cancel`: global `IdempotencyInterceptor` + the `idempotency_key` table (unique `(user, route, key)` arbitrates, replay of the finished envelope for 24 h, 409 while the twin runs, 422 on a changed body, hourly purge cron). Webhooks are idempotent at the DB level instead of the header: the conditional capture (`pending|expired → success`) is the claim, so a replayed IPN is an ack, never a second settle_
- [x] Payment webhook verification — _`POST /payments/ipn/:provider` (`@Public @SkipThrottle @RawResponse`, answers `204`): HMAC-SHA256 signature verified **before** any read (`400 INVALID_SIGNATURE`), order looked up by our own `transaction_ref` (`404`), amount guard (`400 PAYMENT_AMOUNT_MISMATCH`), then capture + settle in one transaction. Adapters live in `src/modules/payments/gateways/` (not `src/integrations/`, which still only has `redis/`); the `simulated` adapter signs exactly like MoMo so the demo and the real path are the same code, and an intermediate or unrecognised provider code maps to `pending` — acked `204`, nothing written — instead of a fabricated decline_
- [ ] Refund execution - _capture-after-close, duplicate charges and a settled transfer's sender refund write `Refund { status: pending }` rows (the outbox: `payment_after_expiry`, `duplicate_payment`, `transfer_settlement`); nothing calls a provider refund API yet and there is no refund IPN_ `[next phase]`
- [ ] Retry strategy — `[blocked]`
- [x] Background jobs — _`ScheduleModule` enabled; refresh-token purge (daily 02:00) + booking sweep (every minute: stale `pending` bookings → `expired`, their still-`pending` payments → `expired`, seats freed) + ticket expiry sweep (every minute: `active` tickets whose showtime ended → `expired` and their still-open transfers → `expired`, one transaction) + lapsed-transfer sweep (every minute: a `pending` transfer past its accept window **or** an `awaiting_payment` deal past its payment deadline → `expired`, its pending attempt expired, the ticket's QR re-armed, both parties notified). Seat holds are **not** swept — each is a Redis key that expires on its own after 600 s_
- [x] Graceful shutdown — _`app.enableShutdownHooks()` plus `PrismaService`/`RedisService` `onModuleDestroy`_
- [x] Health checks — _`GET /api/v1/health/live` (no dependency), `GET /api/v1/health/ready` (`database` + `redis` separately, 503 on failure) and `GET /api/v1/health` as an alias of `/ready` — api-contract §9_
- [x] Hot-path indexes — _`Showtime @@index([movieId, date])`, `Review @@index([movieId])`, `Booking @@index([userId, showtimeId])` (+ `status/expiresAt`, ticket/token indexes) via `20261006153043_add_hot_path_indexes`_
- [x] Request timeout + body limit — _`httpServer.requestTimeout = 30000` (outlasts the 20 s `createBooking` transaction), `json({ limit: '1mb' })`, `urlencoded({ limit: '1mb' })`_
- [ ] Money-type convention — _booking/seat/combo responses `Number()` every Prisma `Decimal` today (verified); keep the rule — every new money field must convert before leaving the service, otherwise JSON carries strings_ `[now]`

### Level 4 — Operations

- [x] Structured logging — _`nestjs-pino`: `LoggerModule.forRootAsync` in `app.module.ts` mounted behind `RequestIdMiddleware` (`genReqId` reuses `req.requestId`), `app.useLogger(app.get(PinoLogger))` so every existing `new Logger(...)` line is emitted by pino. One line per request (method, url, status, duration, reqId, `userId` once the guard resolved it); `authorization`/`cookie`/`set-cookie` redacted; `/api/v1/health*` probes skipped. Pretty-printed in development, newline JSON in production (`info`; `debug` outside it). No metrics/tracing yet_
- [x] Request ID + access log — _`RequestIdMiddleware` is registered **first** in `main.ts` (sets `req.requestId`, echoes `X-Request-Id`; a valid incoming header is reused), pino-http emits the line on `finish` — so unmatched routes, CORS rejections and body-parser failures are logged too_
- [ ] Metrics `[prod only]`
- [ ] Tracing `[prod only]`
- [ ] Docker — _`docker-compose.dev.yml` runs local Postgres 18 + Redis (`pnpm infra:start/stop`); `Dockerfile` + `docker-compose.prod.yml` (api + postgres + redis + nginx, `migrate deploy` at boot, TLS via host certbot) cover VPS single-host deploy; no CI yet_ `[before deploy]`
- [ ] CI/CD — _no workflow_ `[before deploy]`
- [ ] Database backup — _include a restore drill: an untested backup is not a backup_ `[before deploy]`
- [x] Migration strategy — _21 migrations committed (latest `20261023090000_create_payment_method_table`; the `simulated` enum value ships separately in `20261023054111` because PG cannot add an enum value and create a table in one transaction); deploys use `migrate deploy` via `db:deploy` script (`db:migrate` still runs `migrate dev`)_
- [ ] Monitoring `[prod only]`
- [ ] Alerting `[prod only]`
- [ ] Staging environment + deploy runbook — _`docs/demo-runbook.md` covers local demo only; production needs a staging env, deploy steps (`migrate deploy`, env, HTTPS) and a rollback procedure (backup restore)_ `[before deploy]`
- [ ] Dependency audit in CI — _run `pnpm audit` on every build; no bot configured_ `[before deploy]`

### Tests

- [x] Unit tests - _50 `*.spec.ts` files / 301 tests, all passing (`pnpm test`)_
- [ ] E2E tests — _`test/app.e2e-spec.ts` is still the Hello World template_ `[before deploy]`
- [ ] Tests pass in CI `[before deploy]`

### Trailer + Avatar upload (2026-11-05)
- [x] BE trailer: Movie.trailer_url, MovieResearchCandidate.trailer_url, parseTrailerUrl allowlist, DTOs, mapper, POST /admin/movie-research/backfill-trailers (TMDB videos).
- [x] BE avatar: User.avatar_public_id, src/integrations/media/ (port + Cloudinary adapter), POST/DELETE /user/avatar, sharp normalize 512^2 WebP, content-addressed key.
- [ ] Apply migration 20261105100000_add_trailer_and_avatar_public_id + fill CLOUDINARY_*/MEDIA_STORAGE=cloudinary (user).
