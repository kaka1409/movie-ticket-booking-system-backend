# Architecture

Technical overview of the backend — companion material for the project report; day-to-day dev notes live in [`AGENTS.md`](../AGENTS.md).

## 1. Stack & layering

- **NestJS 11** modular monolith, TypeScript, **PostgreSQL + Prisma 7** (`prisma-client` generator, `PrismaPg` driver adapter), **Redis 7** (ioredis — seat holds + response cache, §7), JWT auth (`@nestjs/jwt` + `passport`), Swagger, `@nestjs/schedule`, Terminus health checks.
- Runs on port **8080**, global prefix `/api/v1`.

```
HTTP client (frontend Next.js server actions / apiFetch)
        │
Controller    route binding, DTO metadata, Swagger annotations,
              wraps results in SuccessResponse — no business logic
        │
Service       business rules, transactions, cron jobs, AppException
        │
Repository    Prisma query shaping + row → API mapping
        │
PrismaService  (@Global module) — PrismaClient over PrismaPg pool
```

> **Uniform layering**: every domain module owns a `<feature>.repository.ts` and its service never injects `PrismaService` directly. The service owns the transaction boundary: it calls `<feature>Repository.withTransaction(fn)` (a thin wrapper over `prisma.$transaction`) and threads the returned `tx` client into repository methods. Documented exceptions to "always a repository": `health`, `database/prisma` and `common/guards` (infrastructure, not domain).

**Module layout** — one directory per feature under `src/modules/`:

```
<feature>/
├── <feature>.module.ts       # providers (services, guards with deps)
├── <feature>.controller.ts   # routes + @ApiTags/@ApiOperation (root when it is the only one)
├── controllers/              # only when the module has >1 controller
├── <feature>.repository.ts   # Prisma queries (every domain module)
├── <feature>.service.ts      # business logic (one service → module root)
├── services/                 # only when the module has >1 service
├── dto/                      # class-validator request DTOs (one class per file)
├── schemas/                  # zod response schemas (*.response.schema.ts)
├── mappers/                  # aggregate/derived mappers (*.mapper.ts)
├── interfaces/               # one interface per file (*.interface.ts)
├── types/                    # one type alias per file (*.type.ts, with the const array it derives from)
├── utils/                    # pure functions (*.util.ts, spec co-located)
└── errors/                   # one error class per file (*.error.ts)
```

**File-placement rules**: **one declaration per file** — a file that holds a class (controller, service, repository, DTO, error) holds nothing else. Shapes are grouped by kind: `interfaces/` (`*.interface.ts`, one interface each), `types/` (`*.type.ts`, one type alias each; a union derived from a const array ships together with that array), `utils/` (`*.util.ts`, pure functions grouped by concern, never stateful), `errors/` (`*.error.ts`, one error class each). `dto/` = request DTOs only (one class per file); `schemas/` = zod response shaping (a schema and its `z.infer` alias stay together — they are one declaration); `mappers/` = aggregate/derived pure functions, and they keep their Prisma `*_INCLUDE` const plus the payload alias it types (`BookingWithDetail`, `TicketWithDetail`, …) because splitting those would create import cycles; `services/` only when a module has more than one service; `controllers/` only when a module has more than one controller. Shared cross-domain aliases (`DatabaseClient`, `AuthenticatedUser`, `JwtPayload`, `JsonRecord`) live in `src/common/types/`. Specs stay co-located with the file under test (no separate `/spec` folder) and follow its name (`momo-signature.util.spec.ts`). `modules/` holds **business domains only**; cross-cutting infrastructure that happens to be a Nest module (`common/cache/`, `common/idempotency/`) lives under `common/`, and its decorator/interceptor sit in the kind folders (`common/decorators/`, `common/interceptors/`) like `@Cache`/`CacheInterceptor`.

**Registered feature modules** (`app.module.ts`): Auth, Users, Movies, Cast, Reviews, Showtimes, Cinemas, Genres, MovieFormats, AgeRatings, Combo, Food, Payments, Seats, Bookings, Tickets, Wishlist, Notifications, Contact — plus `ConfigModule` (global, `.env.local`), `PrismaModule` (global), `RedisModule` (global — connection only, §7), `IdempotencyModule` (`common/idempotency/` — infrastructure, no controller), `ScheduleModule`, `HealthModule`, `ThrottlerModule`. `NotificationsModule` also hosts the push-only `NotificationsGateway` (Socket.IO, §Realtime in `api-contract.md`), which is served by a `RedisIoAdapter` installed in `main.ts` (Redis pub/sub fan-out). check-in is not a module of its own (it lives in `tickets/`). `CastModule` owns both `CastMember` (shared actor catalog) and the `MovieCast` link — its movie-scoped routes keep the `/movies/:slug/cast` URLs, and `MoviesModule` imports it so movie create resolves members by name instead of duplicating them.

**Rating sync**: `ReviewsModule` imports `MoviesModule` so a review write recomputes `movie.rating` inside its own `Serializable` transaction (`ReviewsService` → `MoviesService.refreshRating(movieId, tx)`). `MoviesRepository.refreshRating` aggregates the non-deleted reviews and writes the average, or `NULL` once the movie has none - there is no fallback score, so a movie's rating is always the crowd's (a `null` rating means "not rated yet").

**Review votes**: `review_vote` holds one row per `(review, user)` and `review.upvote_count`/`downvote_count` mirror it. The vote transaction writes the row and then **recomputes** both tallies with a `groupBy` (never a `+1` delta), so a lost race or a replayed request can't drift the counters; `PUT /reviews/:reviewId/vote` carries the desired side, `DELETE` clears it, and re-sending either is idempotent. The denormalized columns exist for two reasons: the public list must stay one query, and `sort=helpful` needs `ORDER BY upvote_count`, which Prisma cannot express over an aggregate (backed by `review(movie_id, upvote_count DESC)`). Votes invalidate only the `reviews` namespace — the movie score is the review average, so a vote can never move it — and they never notify the author.

**Notifications — two delivery shapes**: a plain `notify*` producer inserts the row and pushes it immediately (never throws: delivery must not fail the request). A money-critical producer instead uses `notify*Within(client, …)` → `NotificationsService.deliverWithin`, which renders and inserts **inside the caller's transaction** on the same client (so a ticket minted earlier in that transaction is visible to its own notice) and returns the row unpublished; the caller calls `publishDelivered(rows)` once the transaction commits. The five groups are booking settle, transfer settle, decline, the expiry sweep (one batch push after the loop) and the ticket refund. A lost payment/refund receipt is unrecoverable, while a lost "offer declined" costs a click — hence only these five. `deliverWithin` deliberately does **not** catch: in PostgreSQL a failed statement aborts the whole transaction, so swallowing it would hide the reason while the caller commits a dead unit; the money transaction rolls back and the provider retries the (conditionally idempotent) capture.

---

## 2. Request lifecycle

```
request
  │  RequestIdMiddleware                          (main.ts — registered FIRST: a
  │  │  valid incoming `X-Request-Id` is reused, otherwise a UUID; echoed back)
  │  pino-http (nestjs-pino)                      (one line per request on
  │  │  `finish` — method, url, status, duration, reqId, userId; authorization
  │  │  header and cookies redacted; /health probes skipped)
  │  cookie-parser middleware                      (main.ts)
  │  global ValidationPipe { whitelist, transform, forbidNonWhitelisted }
  │     └─ per-param DTO validation → 400 VALIDATION_ERROR
  │  guards — global deny-by-default (`GlobalAuthGuard` + `RolesGuard` as `APP_GUARD`), refined per route
  │     ├─ JwtAuthGuard        Bearer JWT
  │     ├─ ReadAuthGuard       Bearer OR refreshToken cookie
  │     └─ OptionalReadAuthGuard  Bearer OR cookie, no failure if absent
  ▼
interceptor (inbound, global)  IdempotencyInterceptor      ← only on @Idempotent routes with the header
  │     claims (user, route, Idempotency-Key) → 409 IDEMPOTENCY_IN_PROGRESS while a twin runs,
  │     replays the stored envelope once the first finished, 422 if the body changed
  ▼
interceptor (inbound, per route)  CacheInterceptor          ← only where @Cache is set
  │     Redis hit  → cached payload, handler never runs
  │     Redis miss/error → handler; result written through with a TTL
  ▼
controller → service → repository
  ▼
interceptor (outbound)  TransformInterceptor                ← global, therefore OUTSIDE
  │     SuccessResponse → { data, meta? }  ·  raw value → { data }
  ▼
response
```

> `IdempotencyInterceptor` is registered **outside** `TransformInterceptor`
> (`main.ts` passes them in that order — the first global interceptor is the
> outermost), so it stores and replays the finished `{ data }` envelope and the
> retry answers with the route's own status code. Its store is the
> `idempotency_key` table (`common/idempotency/`), claimed by insert so the
> unique `(user_id, route, key)` — not a read-then-write — decides who runs.

> `CacheInterceptor` must restore a real `SuccessResponse` on a hit, otherwise
> `TransformInterceptor` (which runs after it, because global interceptors are
> registered outside route ones) would wrap the plain object a second time.
> See `src/common/interceptors/cache.interceptor.ts`.

**Errors** — any throw flows through the global filters (registered in `main.ts:25`), each covering its own family:

| Filter                  | Catches                                | Behaviour                                                                                                                                                                                                                                                                                               |
| ----------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PrismaExceptionFilter` | Prisma known errors                    | `P2002` → `409 CONFLICT` (email target → `EMAIL_EXISTS`), `P2025` → `404 NOT_FOUND`                                                                                                                                                                                                                     |
| `HttpExceptionFilter`   | `HttpException` (incl. `AppException`) | `AppException` passes through with its explicit `error.code`; everything else maps status → code (`400→VALIDATION_ERROR`, `401→UNAUTHORIZED`, `403→FORBIDDEN`, `404→NOT_FOUND`, `409→CONFLICT`, `422→VALIDATION_ERROR`, `429→RATE_LIMITED`, `500→INTERNAL_SERVER_ERROR`, `502/503→SERVICE_UNAVAILABLE`) |

Response shapes: see [`api-contract.md`](api-contract.md) §0 (success/error envelopes).

**Decorators**: `@CurrentUser()` (`src/common/decorators/current-user.ts`) reads `req.user` populated by `JwtStrategy.validate` / `ReadAuthGuard`; the `AuthenticatedUser` shape it returns is declared once in `src/common/types/authenticated-user.type.ts`.

> **RBAC**: `RolesGuard` is wired as `APP_GUARD`; the `/admin/*` surface declares `@Roles('ADMIN')` throughout (reads add `AdminReadAuthGuard` for the cookie path).

> `@RawResponse()` opts a handler out of `TransformInterceptor`: the handler's
> return value becomes the whole body. Provider webhooks need that — they must
> answer their own ack shape (MoMo: empty `204`), and a `{ data }` envelope reads
> as a failed ack, making the provider retry a payment we already settled.

### Payments: adapter per provider, one settle path

```
payments.controller ──► PaymentIntentService ──► PaymentGatewayRegistry ──► PaymentGateway adapter
   (JWT)                    createIntent / getIntent     mode: simulated | sandbox | live
        └──────────────► PaymentIpnService ─────────────► the same adapter (verify / queryStatus / refund)
   payments-ipn.controller        handleIpn / simulate / sync
   (signature, public, raw 204)
```

- **One port, one adapter per provider.** `PaymentGateway` (`createPayment`, `verifyIpn`, `queryStatus`, `refund`) lives in `modules/payments/interfaces/`; the registry maps the _wire method_ the user picked onto an adapter, because a method is not a provider — demo mode funnels every method through `simulated`. Nothing else in the app imports an adapter class, so a real gateway never touches the payment flow.
- **The attempt is the unit, not the booking.** Every attempt is its own `payment` row (`transaction_ref` unique, provider ids, `qr_payload`/`pay_url`, `expires_at`), so history is append-only and a retry never overwrites an outcome. `payment_one_pending_intent_per_booking` (partial unique index) allows exactly one live intent; the loser of a create race replays the winner.
- **A transfer charge is the same attempt, pointed elsewhere.** `payment.kind = 'transfer'` carries `transfer_id` (the accepted deal) while `booking_id` stays the ticket's original order — that is what keeps the sender's refund route reachable. `payment_one_pending_transfer_intent` is the transfer twin of the booking index, and the attempt's `expires_at` is pinned to `transfer.payment_expires_at` so a retry never buys more time. The accept itself creates no charge: `POST /payments/transfers/:transferId/create` is the get-or-create.
- **The webhook is the only place money is recognised.** `handleIpn` verifies the signature _before_ reading anything, looks the attempt up by our own order id, guards the amount, then runs **one** transaction: capture (`pending|expired → success`) → `settlePendingBooking` (status + window decided in SQL) → mint the ticket. A settle that cannot happen — the window closed, or a twin attempt already paid — writes a `refund` row **in the same transaction**, so a captured charge is never left undecided and no later reader has to guess. `captureCharge` branches on `payment.kind`: a transfer capture instead claims the deal (`awaiting_payment → accepted`, conditional), moves `ticket.ownerId` to the recipient, rotates the QR **once**, and opens `Refund { reason: transfer_settlement }` on the sender's original payment — all in that one transaction. Late money on a closed deal is always refunded (`payment_after_expiry` / `duplicate_payment`), never settled.
- **No provider HTTP inside a transaction.** `createIntent` commits the row first, calls the provider after the lock is released, then attaches the handle with a conditional `updateMany` (an attempt expired meanwhile is not resurrected).
- **The demo does not fake the settle.** `POST /payments/:bookingId/simulate` mints a _signed_ payload with the `simulated` adapter (same HMAC scheme and field order as MoMo) and feeds it through `handleIpn`, so what a demo exercises is the production webhook path.
- **Reachable is not the same question as sellable.** `getGateway`/`getProvider` answer "can an adapter handle this method/provider right now" from the **credentials** alone; `isEnabled`/`forMethod` additionally honour the sales switch (`MOMO_ENABLED`) and the mode (a demo server sells only `simulated`, never a real gateway). Webhooks and `/sync` resolve through the first pair, so switching a method off stops new charges without orphaning the ones already open — otherwise their callbacks would answer `404` and the money would never be recognised.
- **The catalog is data, not code.** `GET /payment-methods` reads the `payment_method` table (order, labels, translations, `is_active`) so an operator can reorder, retranslate or pull a method without a deploy; `enabled` is recomputed per request as `is_active && registry.isEnabled(id)`, because "the row exists" and "we can take money for it here" are different questions. A disabled row stays in the payload — the app renders it as coming soon.
- **A webhook says three things, not two.** `GatewayIpn.outcome` is `success | failure | pending`: MoMo reports intermediate states (`1000` waiting for the user, `8000`/`9000` authorised) and may add codes nobody has seen yet. `pending` is acked with `204` and writes **nothing** — recording a decline for a charge that may still be captured is the one wrong answer that costs money. `failed` stays reserved for codes the adapter can classify as terminal.
- **Signatures follow the provider's template, not a generic payload.** MoMo signs a _different field order per endpoint_ and includes `accessKey` (not in the body) while excluding `partnerName`/`storeId`/`lang`/`autoCapture`; empty optional fields still emit `key=`. `modules/payments/utils/momo-signature.util.ts` holds one immutable field list per surface (`create`, `createResponse`, `ipn`, `query`, `refund`), and the create **response** is verified too, so a swapped `payUrl`/`qrCodeUrl` cannot become the QR the app renders.

---

## 3. Authentication & session flow

```
POST /auth/register
  bcrypt.hash(password, 10) → user row (role USER)

POST /auth/login
  bcrypt.compare ✓ → sign access JWT { sub: userId, role }
                      (expiry JWT_EXPIRES_IN, default 1h)
                    → generate random 64-hex refresh token
                      → refresh_token row (expiresAt = now + REFRESH_TOKEN_EXPIRES_IN, default 30d)
                    → Set-Cookie: refreshToken
                        HttpOnly · Secure · SameSite=Strict · Path=/ · Max-Age=30d
  body → { accessToken, user }   (refresh token never in the body)

POST /auth/refresh               ← cookie only
  DB lookup → checks: exists · revoked = false · expiresAt > now
  → revoke old row (rotation) → new access JWT + new refresh row + rotated cookie

POST /auth/logout
  revoke DB row if cookie present → clear cookie → { message }

GET  /api/v1/user etc.            ← Authorization: Bearer <accessToken>
  JwtAuthGuard → passport-jwt → JwtStrategy.validate
  → req.user { id, role, fullname, email }

GET  /api/v1/bookings/:id         ← Bearer OR refreshToken cookie
  ReadAuthGuard — the frontend keeps access tokens in RAM only,
  so server components (status pages) forward cookies instead;
  cookie path = DB lookup (revoked/expiresAt), not a JWT signature check
```

Cron: `cleanupExpiredRefreshTokens()` deletes expired rows **daily at 02:00**.

Frontend contract (see FE `AGENTS.md`): access token lives in React state (RAM) only; the cookie is managed by FE server actions; a mid-session `401` dispatches `UNAUTHORIZED_EVENT` → clear state → redirect to login.

Known gaps (audit): refresh tokens stored **plaintext** in DB; `REFRESH_TOKEN_SECRET` env is dead config (cookie is opaque random, not a JWT).

---

## 4. Module dependency order

```
common/ (decorators, guards, filters, interceptors, cache,
         response, constants, utils)
   └─ integrations/redis       (RedisService — global, §7)
   └─ integrations/mail        (MailService — global; disabled|resend transports)
   └─ auth ─ users ─ reviews          (identity & profile)
   └─ movies ─ genres / formats / age-ratings   (catalog)
   └─ cinemas ─ showtimes             (venue & schedule)
   └─ seats ─ combo ─ food ─ bookings ─ payments   (booking flow)
```

Read the booking flow's concurrency/transaction design in [`booking-api-contract.md`](booking-api-contract.md) §3/§5 — it is the only part of the system with interactive transactions (`$transaction`) and uniqueness-driven concurrency control.

### Admin management (CRUD-first)

Admin verbs are NOT a parallel application: they hang off each domain's existing controller/service (api-contract §12 lists the full table). The guarantees that make it safe:

- **Guards per route** — admin reads sit under `/admin/*` as `@Public()` + `AdminReadAuthGuard` + `@Roles('ADMIN')` (cookie-or-Bearer for server components); admin writes are Bearer-only `@Roles('ADMIN')`. Literal admin paths (e.g. `/admin/transactions/export`) are declared before any `/:param` route.
- **Cache coherence** — every admin write ends with `cacheInvalidation.invalidateNamespaces(...)` naming every read family it can denormalize (a cinema rename clears `cinemas`, `showtimes` AND `movies`; a genre write clears `genres` + `movies`).
- **Immutable history** — referenced rows are deactivated, never deleted: shared `requireNotInUse` (food/utils) answers `409 IN_USE` for food/combos when `booking_food`/`booking_combo` exists, and genres/formats/age-ratings when `movie_genre`/`showtime`/`movie` points at them.
- **One true seat path** — room seats are only ever replaced through `POST /admin/rooms/:id/seat-layout`, which swaps `RoomSeatConfig` segments and re-derives `Seat` rows inside one repo transaction; refused with `409 ROOM_IN_USE` the moment the room has showtimes (seat ids would rotate under live bookings).
- **Showtime collisions** — admin `POST /admin/showtimes` re-runs the same `btree_gist` overlap window the booking flow trusts, answering `409 SHOWTIME_CONFLICT`; `end_time` derives from `start + duration + SHOWTIME_CLEANING_BUFFER_MINUTES` (mirrors the seed SQL).
- **Bans, not deletes** — `PATCH /admin/users/:id/status` flips `UserStatus`, revokes the account's live refresh tokens in the same path, and login/refresh refuse `403 ACCOUNT_BANNED`; booking history is untouched. Role changes refuse self-editing (`SELF_ROLE_CHANGE`) and the demote of the last active admin is counted inside one transaction.
- **Moderation, not owner erasure** — `Review.deleted_at` is stamped only by the ADMIN branch of `DELETE /reviews/:id`; owner deletes stay hard. The queue (`GET /admin/reviews/deleted`) and restore (`PATCH /admin/reviews/:reviewId/restore`) read/write only soft-deleted rows.

---

## 5. Background jobs

`ScheduleModule.forRoot()`; jobs live inside their feature services:

| Job                                            | Schedule     | What it does                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BookingsService.expireOverduePendingBookings` | every minute | flip `pending` bookings past `expires_at` → `expired`, their still-`pending` payments → `expired` (a late success webhook then captures the attempt and queues a refund instead of losing the money), and delete their seat reservations — one transaction **per candidate row**, and the flip is conditional (`where status = 'pending'`), so a booking paid in the same tick keeps its payment and reservations — frees the seats; only the row that actually flipped notifies its owner (`booking_expired`, the movie travels with the candidate select) |
| `TicketsService.expireOverdueTickets`          | every minute | flip `active` tickets past `showtimeEnd` → `expired`, closing every transfer still open on them (`pending` / `awaiting_payment` → `expired`) in the same transaction — a ticket must never be `expired` while a transfer claims it; any capture that arrives afterwards is refunded (`payment_after_expiry`)                                                                                                                                                                                        |
| `TicketsService.sendShowtimeReminders`         | every minute | one `showtime_reminder` per `active` ticket whose showtime starts inside `SHOWTIME_REMINDER_LEAD_HOURS` (12 h). `ticket.reminder_sent_at` is the dedupe key, claimed with a conditional `updateMany` **before** publishing → at-most-once across instances and ticks; tickets sold inside the window, started showtimes, non-`active` tickets and tickets with an open transfer are skipped. The `date` pre-filter is widened by a day (wall clock vs instant) and the exact check runs per row |
| `TicketTransferService.expireLapsedTransfers`  | every minute | close a `pending` transfer once the accept window closed (`showtimeStart − 2 h`), or an `awaiting_payment` one past `payment_expires_at` → `expired` (its pending attempt → `expired` too), re-arm the ticket's QR (`revoked_at = NULL`, guarded on no other open transfer) and notify both parties — a lapsed offer must not keep the owner locked out of the gate                                                                 |
| `AuthService.cleanupExpiredRefreshTokens`      | daily 02:00  | delete expired `refresh_token` rows                                                                                                                                                                                                                                                                                                                                                                                                 |
| `AuthService.cleanupExpiredEmailTokens`        | daily 02:00  | delete `email_token` rows that are expired **or** already used (same Redis lock pattern)                                                                                                                                                                                                                                                                                                                                            |
| `EmailDispatchService.dispatchEmails`          | every minute | drain the `email_message` outbox (booking e-tickets): claim with `claim_token` fencing + `attempts` cap (8), render the template by `payload.kind`, send via `MailService`; provider refusal/throw → requeue `PENDING`, cap → `FAILED`. E-tickets render in `vi` (User has no locale column)                                                                                                                                          |
| `RefundDispatchService.dispatchRefunds`        | every minute | drain the `refund` outbox: claim with `claim_token` fencing + claim-time `attempts` cap, call `gateway.refund(...)` with the stored provider handles, resolve terminal state or requeue `pending` (transport throw) / `failed` (provider refusal). Same fencing pattern as the mail outbox                                                                                                                                              |

There is no soft-hold sweep any more: seat holds are Redis keys with a 600 s TTL that remove themselves. `POST /bookings` still lazily replaces the caller's own pending booking as a safety net when the cron lags (booking contract §5.3), using the same conditional flip.

### Time & timezone convention

- **`timestamptz` columns** (`createdAt`, `expiresAt`, `usedAt`, `issuedAt`, …) are real instants. The pg pool pins its session to UTC (`options: '-c timezone=UTC'` in `PrismaService`) because `@prisma/adapter-pg` drops the offset while parsing PG's text form — with a Bangkok session every read came back 7 h ahead. Comparisons that matter (`expiresAt > now`) are therefore made **in SQL**, never against the Node clock.
- **`date` / `time` columns** (showtimes) carry no zone and are _cinema wall clock_. The adapter decodes them into UTC-encoded Dates (`2026-10-06` → `2026-10-06T00:00:00.000Z`, `09:05:00` → `1970-01-01T09:05:00.000Z`), so the clock is read with **UTC getters** (`formatTime`) and a `date` + `time` pair is resolved into an instant against an explicit zone, `CINEMA_TIME_ZONE = 'Asia/Ho_Chi_Minh'` (`common/utils/time-zone.ts`) - never against the host timezone (a production container runs in UTC). Reading those columns with local getters/setters shifted every showtime by the host offset (+7 h on the Bangkok dev machine). `todayInZone()` yields the UTC-midnight Date a `date` filter expects.
- Wall-clock-aware sweeps widen their date pre-filter by one day and let the exact per-row check decide (e.g. `getActiveTicketsUpTo`).

---

## 6. Configuration

- `ConfigModule` (global) loads **`.env.local`** (gitignored; `.env.example` is the committed template).
- `prisma7.config.ts` reads `DATABASE_URL` via `env()` for migrations.

| Variable                                 | Purpose                                        | Default                    |
| ---------------------------------------- | ---------------------------------------------- | -------------------------- |
| `PORT`                                   | HTTP port                                      | `8080`                     |
| `DATABASE_URL`                           | PostgreSQL connection string                   | —                          |
| `JWT_SECRET`                             | access-token signing key                       | —                          |
| `JWT_EXPIRES_IN`                         | access-token TTL                               | `1h`                       |
| `REFRESH_TOKEN_SECRET`                   | _dead config_ (see §3)                         | —                          |
| `REFRESH_TOKEN_EXPIRES_IN`               | refresh-cookie/DB TTL                          | `30d`                      |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_DB` | Redis connection (seat holds + response cache) | `localhost` / `6379` / `0` |
| `REDIS_PASSWORD`                         | optional, sent only when set                   | —                          |
| `EMAIL_PROVIDER` / `EMAIL_FROM`          | transactional mail transport (`disabled`\|`resend`) + sender | `disabled` / `PrimeSeat <no-reply@primeseat.local>` |
| `RESEND_API_KEY` / `RESEND_TIMEOUT_MS`   | Resend credential (required when provider=resend — boot fails without it) + fetch timeout | — / `10000` |
| `FE_BASE_URL`                            | frontend origin — base of the verify/reset/e-ticket links inside emails | `http://localhost:3000` |

- **Env is validated at boot** by `src/config/env.validation.ts` (zod) via `ConfigModule.validate` — a missing/malformed `DATABASE_URL`, short `JWT_SECRET`, or a bad duration fails startup with the offending key named.
- **CORS**: origin comes from `CORS_ORIGINS` (comma-separated allowlist, default `http://localhost:3000`), `credentials: true`.
- **Swagger**: gated by `ENABLE_SWAGGER` (unset → on unless `NODE_ENV=production`); UI at `http://localhost:8080/docs` (bearer scheme `JWT-auth`; response shapes documented in [`api-contract.md`](api-contract.md), not in Swagger).
- **`GET /health/live`**: liveness only — the process answers HTTP, no dependency is touched (a PG/Redis blip must never restart the container).
- **`GET /health/ready`**: readiness — `database` (`PrismaHealthIndicator.pingCheck`) plus a `redis` `PING` with a 3 s timeout; either failing → 503, so the load balancer drains the instance without killing it.
- **`GET /health`**: kept as an alias of `/ready` for existing probes and uptime checks.

---

## 7. Redis

Two very different relationships to the same server:

| Consumer                                                            | Contract when Redis is down                                                                                                                                                                                                          |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Seat holds** (`seat:{showtimeId}:{seatId}` → `userId`, TTL 600 s) | **hard dependency** — `PUT/GET/DELETE /seat-holds` answer `503 SERVICE_UNAVAILABLE` immediately (`enableOfflineQueue: false`, `maxRetriesPerRequest: 1`). No DB fallback by design: a hold without its TTL would leak blocked seats. |
| **Response cache** (`CacheInterceptor`)                             | **soft dependency** — read/write failures are swallowed and the query falls through to PostgreSQL.                                                                                                                                   |

Other properties worth knowing:

- **Boot never depends on Redis.** The client connects in the background and keeps retrying (`retryStrategy` capped at 5 s), so a developer without Redis still gets the whole API except the hold routes.
- **No `KEYS`.** Enumeration is cursor `SCAN` (`RedisService.getKeys`), so a live server is never blocked.
- **Ordering.** `SET … NX` gives cross-instance atomicity for a single claim; callers inside one instance are additionally serialised by `src/modules/seats/keyed-mutex.ts` (per-showtime, non-reentrant). `POST /bookings` deliberately keeps Redis **outside** its `$transaction` (read before, release after) — see the booking contract §4.9/§5.3.
- **Invalidation.** `CacheInvalidationService` deletes by namespace (`cache:{namespace}:*`) and is wired to review writes; a failed pass only defers an update until the entry's TTL (≤ 30 min) lapses.
- **Compose file.** `docker-compose.dev.yml` at the repo root (`postgres:18-alpine` + `redis:7-alpine`, named volumes, healthcheck) — `pnpm infra:start` (host ports 9000/9001).
