# AGENTS.md - backend

## Commands

```bash
pnpm start:dev        # dev server with watch (port 8080)
pnpm build            # production build
pnpm lint             # ESLint
pnpm test             # Jest unit tests
pnpm test:e2e         # e2e
pnpm prisma generate  # regenerate client after schema changes
```

Never run `migrate dev|deploy|reset` or `db push` - the user owns migrations. Verify with `/verify-be`.

## Architecture

- NestJS 11, global prefix `/api/v1`, port 8080 (matches FE `BACKEND_URL`).
- Flow: `controller -> service -> repository -> prisma`; services never inject `PrismaService`.
- `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` - unknown fields are a 400.
- Deep dive: `docs/architecture.md` (request lifecycle, auth flows, background jobs, config).

## Project structure

```
src/
  main.ts, app.module.ts     bootstrap + root wiring
  common/                    guards, filters, interceptors, idempotency, cache, shared types/utils
  config/env.validation.ts   zod schema - boot fails fast on invalid env
  database/prisma/           @Global PrismaModule + PrismaService (PrismaPg adapter, session TZ=UTC)
  generated/prisma/          generated client (committed)
  integrations/              generic plumbing only: mail/ (SMTP + templates), media/ (storage), redis/ (holds + cache)
  modules/<domain>/          one folder per domain (auth, movies, showtimes, bookings, payments, tickets, ...)
```

## Tech Stack

- NestJS 11 / PostgreSQL 18 / Prisma 7 (`prisma-client` provider) + `@prisma/adapter-pg`
- Redis 7 (`ioredis`) for seat holds + response cache; `@nestjs/terminus` health checks
- Auth: JWT access token + rotating refresh cookie; bcrypt; class-validator; zod env validation
- Local run: Docker dev stack (PG 9000 / Redis 9001) or native PG 5432 + `primeseat` Redis container

## Key Conventions

- Global prefix: All API routes use `/api/v1/` prefix
- DTO validation: All request bodies validated with class-validator decorators
- Auth: access token returned by login/refresh and sent as `Authorization: Bearer <token>`; refresh token in httpOnly cookie `refreshToken` (secure + env-driven sameSite: `strict` same-site dev, `none` for cross-site prod), rotated on refresh, cleared on logout
- Roles: role field on User model — `USER` or `ADMIN`
- Layering: `controller → service → repository → prisma`. Services never inject `PrismaService` directly; **every domain module owns a `<domain>.repository.ts`**. Documented exceptions: `health`, `database/prisma`, `common/guards`
- Transactions: the **service owns the transaction boundary** — it calls `<domain>Repository.withTransaction(fn)` (a thin wrapper over `prisma.$transaction`) and threads the `tx` client into repository methods (`client: Prisma.TransactionClient | PrismaService = this.prisma`); repositories never open a transaction on their own except through that helper
- Concurrency: never read-then-write for a state transition — put the condition **inside the WHERE** with `updateMany` and let PostgreSQL decide who wins (`expireBookingIfPending`, `settlePendingBooking`, `claimPendingPayment`, `markTicketUsed`, transfer accept/decline). `count === 0` means "somebody else won": roll back, re-read, and answer from the real state. Losing races are replayed where the operation is idempotent (payment settle) instead of surfacing a bare 409
- Time: `timestamptz` = real instants, DB session pinned to UTC (`options: '-c timezone=UTC'` in the pg pool — Prisma 7's adapter drops PG's offset, so a Bangkok session read every instant 7 h ahead); compare windows **in SQL** (`expiresAt: { gt: now }`), never a DB-read `Date` against `Date.now()`. `date`/`time` columns are cinema wall clock (no zone): the adapter decodes them into _UTC-encoded_ Dates, so read the clock with UTC getters (`formatTime`) and resolve a `date` + `time` pair with `wallClockToInstant` / `todayInZone` in [`src/common/utils/time-zone.ts`](src/common/utils/time-zone.ts) (`CINEMA_TIME_ZONE = 'Asia/Ho_Chi_Minh'`) — never the host timezone. See `docs/architecture.md` §5 "Time & timezone convention"
- Showtime specs build fixtures with [`src/common/utils/showtime-fixture.ts`](src/common/utils/showtime-fixture.ts) (`wallClockTime`, `wallClockDate`, `showtimeStartingInMinutes`, `showtimeEndingInMinutes`) so tests never depend on the machine timezone — that file is test-only
- Module file layout (**one declaration per file**): request DTOs in `dto/` (one class per file); zod response schemas in `schemas/` (a schema keeps its `z.infer` alias); aggregate/derived mappers in `mappers/` (**always** a `mappers/` folder when the module has any mapper — a mapper file keeps its Prisma `*_INCLUDE` const and the payload alias it types, e.g. `BookingWithDetail`, `TicketWithDetail`, to avoid import cycles); interfaces in `interfaces/` (`*.interface.ts`, one each); type aliases in `types/` (`*.type.ts`, one each — a union derived from a const array ships with that array, e.g. `NOTIFICATION_TYPES`, `REVIEW_SORT_OPTIONS`); pure functions in `utils/` (`*.util.ts`, grouped by concern); error classes in `errors/` (`*.error.ts`, one each); services in `services/` **only when >1 service** (otherwise at module root); `*.repository.ts`, `*.module.ts` and a single `*.controller.ts` at module root. Shared cross-domain aliases live in `src/common/types/` (`DatabaseClient`, `AuthenticatedUser`, `JwtPayload`, `JsonRecord`). Specs stay **co-located** and follow the file name (`momo-signature.util.spec.ts`), never in a separate `/spec` folder. No bare `index.ts` barrels — deep-import the declaring file
- Controller placement: a module with **exactly one** controller keeps it at the module root; a module with several puts them in `controllers/` (`payments` → 3, `seats` → 2, `tickets` → 2, `cinemas` → `cinemas` + `rooms`). Registration order in `controllers: []` matters where routes overlap (the payments IPN controller must be registered before `PaymentsController`; literal admin paths like `GET /admin/transactions/export` are declared before any `/:param` route in the same controller)
- Admin management: every admin verb lives under `/api/v1/admin/*` (`admin/<domain>` controllers, one declaration per file under `controllers/`). Guards are per-route: admin reads are `@Public()` + `AdminReadAuthGuard` + `@Roles('ADMIN')` (Bearer **or** refresh cookie — server components only carry the cookie); admin writes are Bearer-only via `@Roles('ADMIN')` on the global JWT guard. Every admin write must call `cacheInvalidation.invalidateNamespaces(...)` for the namespaces it can denormalize (see each service's private `invalidate*Namespaces`). Referenced rows are deactivated, never deleted (409 `IN_USE` via `food/utils/snack-in-use.util.ts` `requireNotInUse` — reused by food/combos/genres/formats/age-ratings deletes). A showtime may be deleted only while no booking points at it (`SHOWTIME_IN_USE`); the audit row in `ticket_modification` survives that delete because its `from_/to_showtime_id` are nullable FKs with `SET NULL` (the row's unique `ticket_id` is the one-change lock, so it must not cascade)
- Enums: closed vocabularies are **native PostgreSQL enums** declared in `prisma/schema.prisma`; import the generated values from `src/generated/prisma/client` (e.g. `import { MovieStatus } from 'src/generated/prisma/client'`). Member names equal the wire/DB strings, so no hand-maintained unions or boundary translation. Open catalogs (`Notification.type`, `FoodItem.category`) stay plain strings
- Response shaping: flat Prisma rows parse through a zod `*.response.schema.ts` in `<domain>/schemas/` (`.parse`, never hand literals in services); aggregate/derived shapes (booking/ticket detail, seat map, grouped lists) stay pure functions in `<domain>/mappers/*.mapper.ts`
- Localization: catalog reads take `?lang=en|vn` (`LangQueryDto`, default `en`, unknown → 400); translatable content in nullable `*_vi` columns with `pickLocaleText` fallback (`requested → other → canonical`); codes/enums/titles stay canonical — see `docs/api-contract.md` §0. Notification notices are the exception: they are stored as a `code` + `params` and rendered per locale at read time (`notifications/utils/templates.util.ts` `renderNotice`, `GET /notifications?lang=`). The `genres` filter on `GET /movies` matches `name` OR `nameVi` so VN filter labels work
- Notifications: a producer lives on `NotificationsService`. A plain `notify*` is called **after** the owning transaction commits, with `void` (delivery never fails the request); a money-critical producer uses `notify*Within(client, …)` (→ `deliverWithin`, insert inside the caller's transaction, no publish) and the caller pushes with `publishDelivered(rows)` after commit — booking settle, transfer settle, decline, expiry sweep, ticket refund. `deliverWithin` must not catch: a failed statement aborts the PostgreSQL transaction anyway, so the money path rolls back and the webhook is retried. A row stores `code` + `params`; the wire text is rendered per locale at read time (`notifications/utils/templates.util.ts`), so one inbox reads in either language. A producer must stay silent when the conditional write that decided the state matched 0 rows (replayed IPN, duplicate decline, lost sweep race). One-shot notices dedupe through a conditional `updateMany` on a dedicated column — never a read-then-write: `showtime_reminder` claims `ticket.reminder_sent_at` **before** publishing (at-most-once; a lost delivery is not retried)
- Logging: `nestjs-pino` is the only logger (`LoggerModule.forRootAsync` in `app.module.ts`, `app.useLogger` in `main.ts`). Never `console.*` (ESLint-clean `src/`). A request line carries `reqId` (from `RequestIdMiddleware`), method/url/status/duration and `userId` once the guard resolved it; `authorization`/`cookie`/`set-cookie` are redacted. Health probes are `/health/live` (no dependency) and `/health/ready` (PG + Redis, 503 on failure); `/health` is an alias of ready
- Global PrismaModule: PrismaService available in all modules without importing
- Rating: `movie.rating` is the crowd's score only — the average of the non-deleted reviews, `NULL` while the movie has none (no editorial fallback, no `0` sentinel). `ReviewsModule` imports `MoviesModule` to recompute it inside the review write's `Serializable` transaction (`MoviesRepository.refreshRating` = aggregate + conditional `updateMany`, so a vanished row is a no-op). Read paths must treat `null` as "not rated yet": related-movies ranking orders `nulls: 'last'`, `ratingMin/Max` imply "has a score". `review.rating` is 1–10 (same scale, no conversion).
- Review votes: `review_vote` (PK `(review_id, user_id)`) is the source of truth and `review.upvote_count`/`downvote_count` are denormalized for the list read and `sort=helpful`. Inside one transaction write the row then **recompute** both tallies with `groupBy` (`refreshVoteCounts`) — never a `+1` delta, never a counter without its row. `PUT` carries the desired side (switch = overwrite), `DELETE` clears; both are idempotent and return `{reviewId, upvoteCount, downvoteCount, myVote}`. The author is refused with `403 SELF_VOTE`; a vote invalidates only `reviews` (the movie score is the review average), and it never notifies the author.

## Frontend Integration

- Frontend source: `../movie-ticket-booking-system-frontend/`
- Frontend `libs/api.ts` uses `BACKEND_URL ?? "http://localhost:8080"`
- Frontend is fully implemented — `libs/api.ts` (`apiFetch`) plus `features/*/api.ts` + `action.ts` server actions; treat frontend types as the source of truth for responses
- All API responses must match frontend TypeScript types in `features/*/types.ts`

## Boundaries

- **Always:** verify with `/verify-be` before handover; put state-transition conditions inside the `WHERE` (`updateMany`), never read-then-write; thread `tx` through repository methods inside a service-owned transaction; ship specs co-located with the file they cover.
- **Ask first:** `prisma/schema.prisma` changes (the user owns migrations — never `migrate dev|deploy|reset` or `db push`); changing an endpoint's wire shape (the FE `features/*/types.ts` mirrors it); adding an integration or env var; touching `docs/api-contract*.md` semantics.
- **Never:** `console.*` (pino only); inject `PrismaService` into a service; open a transaction inside a repository (only via `withTransaction`); compare a DB-read `Date` against `Date.now()` or use the host timezone for wall-clock fields; hand-write response literals (zod `*.response.schema.ts`); bare `index.ts` barrels.

## Read on demand

- Architecture / auth / cron: `docs/architecture.md`
- API contract: `docs/api-contract.md` | booking flow: `docs/booking-api-contract.md`
- Endpoint table (implemented vs planned): `docs/api-endpoints.md`
- DB schema: `docs/database.md` | env vars: `docs/env.md`
- Per-module implementation status: `docs/progress.md`
- Prisma 7 traps: `.opencode/skills/be-prisma-7/SKILL.md`
- Module recipe: `.opencode/skills/be-domain-module/SKILL.md`
