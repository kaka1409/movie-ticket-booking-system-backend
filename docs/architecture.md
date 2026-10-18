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
├── <feature>.controller.ts   # routes + @ApiTags/@ApiOperation
├── <feature>.repository.ts   # Prisma queries (every domain module)
├── <feature>.service.ts      # business logic (one service → module root)
├── services/                 # only when the module has >1 service
├── dto/                      # class-validator request DTOs
├── schemas/                  # zod response schemas (*.response.schema.ts)
└── mappers/                  # aggregate/derived mappers (*.mapper.ts)
```

**File-placement rules**: `dto/` = request DTOs only; `schemas/` = zod response shaping; `mappers/` always holds mappers when the module has any; `services/` only when a module has more than one service (otherwise the service sits at the module root); specs stay co-located with the file under test (no separate `/spec` folder).

**Registered feature modules** (`app.module.ts`): Auth, Users, Movies, Reviews, Showtimes, Cinemas, Genres, MovieFormats, AgeRatings, Combo, Food, Payments, Seats, Bookings, Tickets, Wishlist, Notifications — plus `ConfigModule` (global, `.env.local`), `PrismaModule` (global), `RedisModule` (global — connection only, §7), `ScheduleModule`, `HealthModule`, `ThrottlerModule`. `NotificationsModule` also hosts the push-only `NotificationsGateway` (Socket.IO, §Realtime in `api-contract.md`), which is served by a `RedisIoAdapter` installed in `main.ts` (Redis pub/sub fan-out). Empty placeholder directories are kept for future work: `cast`, `refunds` (and the `checkin` module is not created yet).

---

## 2. Request lifecycle

```
request
  │  access-log middleware                        (main.ts — registered FIRST,
  │  │  stamps hrtime, emits the line on res 'finish'; before CORS/helmet so
  │  │  unmatched routes and rejected requests are logged too)
  │  cookie-parser middleware                      (main.ts)
  │  global ValidationPipe { whitelist, transform, forbidNonWhitelisted }
  │     └─ per-param DTO validation → 400 VALIDATION_ERROR
  │  guards — global deny-by-default (`GlobalAuthGuard` + `RolesGuard` as `APP_GUARD`), refined per route
  │     ├─ JwtAuthGuard        Bearer JWT
  │     ├─ ReadAuthGuard       Bearer OR refreshToken cookie
  │     └─ OptionalReadAuthGuard  Bearer OR cookie, no failure if absent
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

> `CacheInterceptor` must restore a real `SuccessResponse` on a hit, otherwise
> `TransformInterceptor` (which runs after it, because global interceptors are
> registered outside route ones) would wrap the plain object a second time.
> See `src/common/interceptors/cache.interceptor.ts`.

**Errors** — any throw flows through the global filters (registered in `main.ts:25`), each covering its own family:

| Filter | Catches | Behaviour |
|---|---|---|
| `PrismaExceptionFilter` | Prisma known errors | `P2002` → `409 CONFLICT` (email target → `EMAIL_EXISTS`), `P2025` → `404 NOT_FOUND` |
| `HttpExceptionFilter` | `HttpException` (incl. `AppException`) | `AppException` passes through with its explicit `error.code`; everything else maps status → code (`400→VALIDATION_ERROR`, `401→UNAUTHORIZED`, `403→FORBIDDEN`, `404→NOT_FOUND`, `409→CONFLICT`, `429→RATE_LIMITED`, `500→INTERNAL_SERVER_ERROR`, `503→SERVICE_UNAVAILABLE`) |

Response shapes: see [`api-contract.md`](api-contract.md) §0 (success/error envelopes).

**Decorators**: `@CurrentUser()` (`src/common/decorators/current-user.ts`, exports the `AuthenticatedUser` shape) reads `req.user` populated by `JwtStrategy.validate` / `ReadAuthGuard`.

> **RBAC**: `RolesGuard` is wired as `APP_GUARD`, but no route declares `@Roles()` yet — there are no admin-only endpoints to protect (tracked in the Production Readiness audit in `AGENTS.md`).

---

## 3. Authentication & session flow

```
POST /auth/register
  bcrypt.hash(password, 10) → user row (role USER)

POST /auth/login
  bcrypt.compare ✓ → sign access JWT { sub: userId, role }
                      (expiry JWT_EXPIRES_IN, default 7d)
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
   └─ auth ─ users ─ reviews          (identity & profile)
   └─ movies ─ genres / formats / age-ratings   (catalog)
   └─ cinemas ─ showtimes             (venue & schedule)
   └─ seats ─ combo ─ food ─ bookings ─ payments   (booking flow)
```

Read the booking flow's concurrency/transaction design in [`booking-api-contract.md`](booking-api-contract.md) §3/§5 — it is the only part of the system with interactive transactions (`$transaction`) and uniqueness-driven concurrency control.

---

## 5. Background jobs

`ScheduleModule.forRoot()`; jobs live inside their feature services:

| Job | Schedule | What it does |
|---|---|---|
| `BookingsService.expireOverduePendingBookings` | every minute | flip `pending` bookings past `expires_at` → `expired`, their `pending` payments → `failed`, and delete their seat reservations (batched `$transaction`) — frees the seats |
| `AuthService.cleanupExpiredRefreshTokens` | daily 02:00 | delete expired `refresh_token` rows |

There is no soft-hold sweep any more: seat holds are Redis keys with a 600 s TTL that remove themselves. `POST /bookings` still lazily replaces the caller's own pending booking as a safety net when the cron lags (booking contract §5.3).

---

## 6. Configuration

- `ConfigModule` (global) loads **`.env.local`** (gitignored; `.env.example` is the committed template).
- `prisma7.config.ts` reads `DATABASE_URL` via `env()` for migrations.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `8080` |
| `DATABASE_URL` | PostgreSQL connection string | — |
| `JWT_SECRET` | access-token signing key | — |
| `JWT_EXPIRES_IN` | access-token TTL | `7d` |
| `REFRESH_TOKEN_SECRET` | *dead config* (see §3) | — |
| `REFRESH_TOKEN_EXPIRES_IN` | refresh-cookie/DB TTL | `30d` |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_DB` | Redis connection (seat holds + response cache) | `localhost` / `6379` / `0` |
| `REDIS_PASSWORD` | optional, sent only when set | — |

- **Env is validated at boot** by `src/config/env.validation.ts` (zod) via `ConfigModule.validate` — a missing/malformed `DATABASE_URL`, short `JWT_SECRET`, or a bad duration fails startup with the offending key named.
- **CORS**: origin comes from `CORS_ORIGINS` (comma-separated allowlist, default `http://localhost:3000`), `credentials: true`.
- **Swagger**: gated by `ENABLE_SWAGGER` (unset → on unless `NODE_ENV=production`); UI at `http://localhost:8080/docs` (bearer scheme `JWT-auth`; response shapes documented in [`api-contract.md`](api-contract.md), not in Swagger).
- **`GET /health`**: Terminus probe — `database` (`PrismaHealthIndicator.pingCheck`) plus a `redis` `PING` with a 3 s timeout; either failing → 503.

---

## 7. Redis

Two very different relationships to the same server:

| Consumer | Contract when Redis is down |
|---|---|
| **Seat holds** (`seat:{showtimeId}:{seatId}` → `userId`, TTL 600 s) | **hard dependency** — `PUT/GET/DELETE /seat-holds` answer `503 SERVICE_UNAVAILABLE` immediately (`enableOfflineQueue: false`, `maxRetriesPerRequest: 1`). No DB fallback by design: a hold without its TTL would leak blocked seats. |
| **Response cache** (`CacheInterceptor`) | **soft dependency** — read/write failures are swallowed and the query falls through to PostgreSQL. |

Other properties worth knowing:

- **Boot never depends on Redis.** The client connects in the background and keeps retrying (`retryStrategy` capped at 5 s), so a developer without Redis still gets the whole API except the hold routes.
- **No `KEYS`.** Enumeration is cursor `SCAN` (`RedisService.getKeys`), so a live server is never blocked.
- **Ordering.** `SET … NX` gives cross-instance atomicity for a single claim; callers inside one instance are additionally serialised by `src/modules/seats/keyed-mutex.ts` (per-showtime, non-reentrant). `POST /bookings` deliberately keeps Redis **outside** its `$transaction` (read before, release after) — see the booking contract §4.9/§5.3.
- **Invalidation.** `CacheInvalidationService` deletes by namespace (`cache:{namespace}:*`) and is wired to review writes; a failed pass only defers an update until the entry's TTL (≤ 30 min) lapses.
- **Compose file.** `docker-compose.yml` at the repo root (`redis:7-alpine`, named volume, healthcheck) — `docker compose up -d`.
