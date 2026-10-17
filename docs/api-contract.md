# API Contract

Authoritative reference for every HTTP endpoint the backend exposes outside the booking flow.

- **Booking flow** (seats, seat holds, combos, food, bookings, payments) has a deeper spec: [`booking-api-contract.md`](booking-api-contract.md) — §5 below is only its endpoint summary.
- **Interactive reference**: Swagger UI at `http://localhost:8080/docs` (request DTOs are annotated; response shapes live in this document).
- **Frontend cross-check**: response shapes consumed by the client are mirrored in `../movie-ticket-booking-system-frontend/src/features/*/types.ts`.

---

## 0. Conventions

### Base URL and envelope

- Base: `http://localhost:8080` — every route is prefixed with `/api/v1` (`main.ts` `setGlobalPrefix`).
- **Success**: HTTP 2xx with a single envelope:

```json
{ "data": <payload>, "meta": { "…": "optional, only when the controller passes it" } }
```

  `meta` currently only carries pagination on `GET /movies` (and is `{}` for the `featured=true` variant). Most endpoints return only `data`.

- **Error**: 4xx/5xx with the error envelope — never both keys:

```json
{ "error": { "code": "ERROR_CODE", "message": "human readable", "details": "optional (AppException only)" } }
```

  Produced by `HttpExceptionFilter` (generic `HttpException` → code mapped from status) and `PrismaExceptionFilter` (`P2002` → 409, `P2025` → 404). `AppException` carries an explicit domain code (see §6).

### Authentication modes

| Mode | Endpoints | Credentials |
|---|---|---|
| **Public** | everything in §2–§3, `GET /reviews*`, auth endpoints, `GET /health` (§9) | none |
| **Bearer JWT** | `/user*`, `POST/PATCH/DELETE /reviews*`, all booking-flow endpoints (§6) | `Authorization: Bearer <accessToken>` |
| **Read auth** | `GET /bookings/:id` (§6), all `/wishlist*` (§5), all `/tickets*` (§7) | Bearer **or** `refreshToken` cookie |

Access tokens come from `POST /auth/login` / `POST /auth/refresh`; the refresh token travels only in an `HttpOnly` cookie. See [`docs/architecture.md`](architecture.md) §3 for the full session flow.

### Validation

- Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` — unknown fields are a 400 (not stripped); known fields are type-coerced (query strings → number/boolean) and validated.
- Failure → `400` with `code: "VALIDATION_ERROR"`, `message` = constraint messages joined by `", "`.
- Path params typed with `ParseUUIDPipe` → invalid UUID is `400 VALIDATION_ERROR` (e.g. `GET /cinemas/:id`).

### Dates and times

- Responses: dates as ISO-8601 strings; showtime `date` as `YYYY-MM-DD`; times as `HH:MM` (24h, local).
- Requests: date query params are `YYYY-MM-DD`.

### Localization (`?lang=`)

- Catalog endpoints accept `?lang=en|vn` (optional, default `en`); unknown codes → `400 VALIDATION_ERROR`. Locale codes match the frontend (`en|vn` — note `vn`, not ISO `vi`).
- Translatable content lives in nullable `*_vi` columns; canonical columns are English. Reads fall back `requested → the other locale → canonical`, so untranslated content degrades to English instead of vanishing (`src/common/utils/locale.ts` `pickLocaleText`).
- Localized today: movie `synopsis`/`featuredLabel`/`featuredDescription`, genre/format/age-rating `name`, combo `name`/`description`, food item `name`, review-filter labels, food-category labels, payment-method `name`/`description`, showtime-dates `dayOfWeek`.
- NOT localized (by design): codes/statuses/enums (stable English keys the FE maps — see §7), proper nouns (titles, people, cinemas, rooms), user content (reviews, contact), error `message` strings (English; clients must branch on `code`, never display `message`).
- `?lang=` is part of the URL, so the response cache partitions per language with no extra work.

---

## 1. Auth & User (6 endpoints)

### `POST /api/v1/auth/register`

| | |
|---|---|
| Auth | public |
| Body | `fullname` (string, min 2) · `email` (valid email) · `password` (min 8, ≥1 uppercase, ≥1 digit, ≥1 special `!@#$%^&*`) |

- `201` → `{"data":{"message":"User registered successfully"}}`
- `409` → `EMAIL_EXISTS` (duplicate email)
- `400` → `VALIDATION_ERROR`

### `POST /api/v1/auth/login`

| | |
|---|---|
| Auth | public |
| Body | `email` (valid email) · `password` (string) |

- `200` → `{"data":{"accessToken":"<jwt>","user":{…user shape below…}}}` plus `Set-Cookie: refreshToken=…; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=2592000`
- `401` → `UNAUTHORIZED` (unknown email or wrong password — message `"Invalid email or password"`)

**User shape** (everywhere user objects appear):

```json
{
  "id": "uuid",
  "name": "display name (DB column fullname)",
  "email": "user@example.com",
  "phone": "0901234567 | null",
  "dob": "1995-03-15T00:00:00.000Z | null",
  "avatarUrl": "https://… | null",
  "role": "USER | ADMIN"
}
```

### `POST /api/v1/auth/refresh`

| | |
|---|---|
| Auth | `refreshToken` cookie only |
| Body | none |

- `200` → same payload as login **plus rotation**: old DB token is revoked, a new refresh token is issued and re-set as cookie.
- `401` → `UNAUTHORIZED` — missing cookie, unknown token, `revoked`, or expired.

### `POST /api/v1/auth/logout`

| | |
|---|---|
| Auth | `refreshToken` cookie (optional — logout always succeeds) |
| Body | none |

- `200` → `{"data":{"message":"Logged out successfully"}}` + cookie cleared. Revokes the DB token.

### `GET /api/v1/user`

| | |
|---|---|
| Auth | Bearer JWT |

- `200` → `{"data":<user shape>}`
- `401` → `UNAUTHORIZED` · `404` → `NOT_FOUND` (id no longer exists)

### `PATCH /api/v1/user`

| | |
|---|---|
| Auth | Bearer JWT |
| Body | all optional: `fullname` (min 2) · `phone` (string) · `dob` (`YYYY-MM-DD`) — omitted fields are untouched |

- `200` → `{"data":<user shape>}` (updated)
- `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR`

---

## 2. Movie catalog (5 endpoints)

### `GET /api/v1/movies`

| | |
|---|---|
| Auth | public |

Query parameters (all optional):

| Param | Type | Notes |
|---|---|---|
| `lang` | `en` \| `vn`, default `en` | response language for localizable content (§0 Localization) |
| `featured` | boolean-ish | only the exact string `"true"` enables it; returns the featured list with `meta: {}` |
| `status` | `now_showing` \| `coming_soon` \| `ended` | |
| `search` | string | matches title, director, synopsis (both locales) or genre name (both locales), case-insensitive |
| `genres` | string | comma-separated names, e.g. `Action,Sci-Fi` — canonical or Vietnamese names both match |
| `rating` | string/number | minimum rating (e.g. `4.5`) |
| `ageRating` | string | e.g. `PG-13` |
| `durationMin` / `durationMax` | int ≥ 0 | inclusive minutes |
| `format` | string | movie must have ≥1 showtime with this format (e.g. `IMAX`) |
| `releaseFrom` / `releaseTo` | `YYYY-MM-DD` | inclusive release window |
| `page` | int 1–50, default `1` | |
| `limit` | int ≥ 1, default `12` | |

- `200` → `{"data":[<movie item>…],"meta":{"total":42,"totalPages":4,"page":1,"limit":12,"hasNextPage":true}}` (`meta` is `{}` when `featured=true`)
- `400` → `VALIDATION_ERROR`

**Movie item** (same keys on list and detail — list queries omit heavy columns and the mapper falls back to `""` / `[]`):

```json
{
  "id": "uuid",
  "title": "Interstellar",
  "slug": "interstellar",
  "genre": "Action, Sci-Fi",
  "genres": ["Action", "Sci-Fi"],
  "rating": 8.5,
  "duration": 149,
  "src": "poster url | omitted-undefined → null in JSON",
  "posterUrl": "poster url | null",
  "synopsis": "…(empty string on list)",
  "director": "…(empty string on list)",
  "language": "…(empty string on list)",
  "ageRating": "PG-13",
  "featuredLabel": "…",
  "featuredDescription": "…",
  "releaseDate": "2026-09-01 | \"\" (YYYY-MM-DD)",
  "cast": [{ "name": "…", "role": "…", "src": "…(imageUrl)" }]
}
```

`rating` is converted with `Number()` (DB stores `Decimal(2,1)`).

### `GET /api/v1/movies/:slug`

| | |
|---|---|
| Auth | public |
| Path | `slug` — unique movie slug |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":<movie item>}` with `synopsis`/`director`/`language`/`cast` populated
- `404` → `NOT_FOUND` · `400` → `VALIDATION_ERROR`

### `GET /api/v1/genres` · `GET /api/v1/formats` · `GET /api/v1/age-ratings`

| | |
|---|---|
| Auth | public |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":[{"id":"uuid","name":"Action"}, …]}` — active rows, ordered by `sortOrder` then `name`; `name` resolves per `lang`.
- `formats`: `2D`, `IMAX`, `4DX`; `age-ratings`: `P`, `PG-13`, `R`, `NC-17` (seeded lookups).

---

## 3. Cinemas & Showtimes (5 endpoints)

### `GET /api/v1/cinemas`

| | |
|---|---|
| Auth | public |

- `200` →

```json
{
  "data": [
    {
      "id": "uuid",
      "name": "PrimeSeat Thủ Đức",
      "address": "…",
      "badge": "string (\"\" when null)",
      "roomCount": 5,
      "rooms": [{ "id": "uuid", "name": "Room 1" }]
    }
  ]
}
```

### `GET /api/v1/cinemas/:id`

| | |
|---|---|
| Auth | public |
| Path | `id` (UUID) |

- `200` → `{"data":<cinema object above>}`
- `404` → `NOT_FOUND` · `400` → invalid UUID

### `GET /api/v1/showtimes`

| | |
|---|---|
| Auth | public |

| Param | Required | Notes |
|---|---|---|
| `movieSlug` | ✅ | unknown slug → `404` |
| `date` | ✅ | `YYYY-MM-DD` |
| `cinemaId` | — | UUID filter |

- `200` → grouped by cinema:

```json
{
  "data": {
    "date": "2026-10-07",
    "movie": { "id": "uuid", "title": "…", "slug": "…", "posterUrl": "…", "duration": 149, "ageRating": "PG-13" },
    "cinemas": [
      {
        "id": "uuid", "name": "…", "address": "…", "badge": "…",
        "showtimes": [
          { "id": "uuid", "startTime": "13:30", "endTime": "16:00", "format": "2D", "roomId": "uuid", "roomName": "Room 1", "isAvailable": true }
        ]
      }
    ]
  }
}
```

  `isAvailable` = start time is still in the future (computed, not stored).

- `404` → `NOT_FOUND` (movie) · `400` → `VALIDATION_ERROR`

### `GET /api/v1/showtimes/dates`

| | |
|---|---|
| Auth | public |
| Params | `movieSlug` (required), `lang` (optional, §0 Localization) |

- `200` → `{"data":[{"date":"2026-10-07","dayOfWeek":"Wed","day":7,"month":10,"hasShowtimes":true}, …]}` — only dates **≥ today** that have showtimes. `dayOfWeek` is the locale short token, uppercased by the client (`FRI` / `TH 6`).
- `404` → `NOT_FOUND` (movie)

### `GET /api/v1/showtimes/:id`

| | |
|---|---|
| Auth | public |
| Path | `id` (UUID) |

- `200` →

```json
{
  "data": {
    "id": "uuid", "date": "2026-10-07", "startTime": "13:30", "endTime": "16:00",
    "format": "2D", "isAvailable": true,
    "movie": { "id": "uuid", "title": "…", "slug": "…", "posterUrl": "…", "duration": 149, "ageRating": "…" },
    "cinema": { "id": "uuid", "name": "…", "address": "…", "badge": "…" },
    "room": { "id": "uuid", "name": "Room 1" }
  }
}
```

- `404` → `NOT_FOUND` · `400` → invalid UUID

---

## 4. Reviews (6 endpoints)

### `GET /api/v1/reviews/me`

| | |
|---|---|
| Auth | Bearer/cookie (always the current user's rows) |
| Query | `skip` (default `0`) · `limit` 1–20 (default `10`) · `sort` (`recent` default \| `highest` \| `lowest`) · `lang` |

- `200` → `{"data":{"reviews":[{"id":"uuid","rating":5,"comment":"…","createdAt":"2026-10-01T10:00:00.000Z","movie":{"id":"uuid","slug":"…","title":"…","genre":"Sci-Fi","src":"https://…","posterUrl":"https://…"}}],"total":3}}` (`genre` localized per `lang` with EN fallback)

### `GET /api/v1/reviews/filters`

| | |
|---|---|
| Auth | public |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":[{"key":"recent","label":"Recent"},{"key":"highest","label":"Highest Rated"},{"key":"lowest","label":"Lowest Rated"}]}` (labels resolve per `lang`)

### `GET /api/v1/reviews`

| | |
|---|---|
| Auth | public |

| Param | Required | Notes |
|---|---|---|
| `movieSlug` | ✅ | unknown slug → `404` |
| `skip` | — | int ≥ 0, default `0` |
| `limit` | — | int 1–20, default `10` |
| `sort` | — | `recent` (default) \| `highest` \| `lowest` |
| `lang` | — | `en` (default) \| `vn`; accepted for catalog-wide uniformity, the review payload itself is not localized |

- `200` →

```json
{
  "data": {
    "reviews": [
      {
        "id": "uuid", "userId": "uuid", "rating": 5,
        "comment": "…", "createdAt": "2026-10-01T09:00:00.000Z",
        "user": { "id": "uuid", "name": "…", "avatarUrl": "https://… | \"\"" }
      }
    ],
    "total": 12,
    "ratingSummary": {
      "average": 4.5,
      "total": 12,
      "ratingSummary": [
        { "stars": 5, "count": 6 }, { "stars": 4, "count": 4 },
        { "stars": 3, "count": 1 }, { "stars": 2, "count": 1 }, { "stars": 1, "count": 0 }
      ]
    }
  }
}
```

  (`comment` and `avatarUrl` are `""` when the DB value is null; `ratingSummary` has exactly 5 entries, stars 5→1.)

### `POST /api/v1/reviews`

| | |
|---|---|
| Auth | Bearer JWT |
| Body | `movieSlug` (string) · `rating` (int 1–5) · `comment` (string, trimmed, non-empty, max 500) |

- `201` → `{"data":<review object>}`
- `409` → `ALREADY_REVIEWED` (one review per user per movie — unique constraint)
- `404` → `NOT_FOUND` (movie) · `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR`

### `PATCH /api/v1/reviews/:reviewId`

| | |
|---|---|
| Auth | Bearer JWT, **owner only** |
| Path | `reviewId` (UUID) |
| Body | at least one of `rating` (int 1–5) · `comment` (trimmed, non-empty, max 500) |

- `200` → `{"data":<review object>}`
- `400` → `VALIDATION_ERROR` (neither field supplied / invalid UUID)
- `403` → `FORBIDDEN` (not the owner) · `404` → `NOT_FOUND` · `401` → `UNAUTHORIZED`

### `DELETE /api/v1/reviews/:reviewId`

| | |
|---|---|
| Auth | Bearer JWT, **owner only** |
| Path | `reviewId` (UUID) |

- `200` → `{"data":{"id":"<reviewId>","deleted":true}}`
- `403` → `FORBIDDEN` · `404` → `NOT_FOUND` · `401` → `UNAUTHORIZED`

---

## 5. Wishlist (3 endpoints)

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie), always scoped to the current user — a wishlist entry is inherently owned, so there is no 403 path.

### `GET /api/v1/wishlist`

| | |
|---|---|
| Auth | Bearer/cookie |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":[{ "movieId":"uuid", "addedAt":"2026-10-01T10:00:00.000Z", "movie":{ "id":"uuid", "slug":"…", "title":"…", "genre":"Sci-Fi", "genres":["Sci-Fi"], "rating":8.7, "duration":169, "src":"https://…", "posterUrl":"https://…", "status":"now_showing", "ageRating":"PG-13", "releaseDate":"2014-11-07" } }]}` (newest first; `genre` localized per `lang` with EN fallback, `status` ∈ `now_showing` | `coming_soon` | `ended`)

### `POST /api/v1/wishlist/:movieId`

| | |
|---|---|
| Auth | Bearer/cookie |
| Path | `movieId` (UUID) |

- `201` → `{"data":<wishlist item>}`
- `409` → `ALREADY_WISHLISTED` (composite PK — the FE only POSTs unliked ids, so this surfaces on double-tap races)
- `404` → `NOT_FOUND` (movie) · `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR` (non-UUID)

### `DELETE /api/v1/wishlist/:movieId`

| | |
|---|---|
| Auth | Bearer/cookie |
| Path | `movieId` (UUID) |

- `200` → `{"data":{"movieId":"<movieId>","deleted":true}}`
- `404` → `NOT_FOUND` (movie not in wishlist) · `401` → `UNAUTHORIZED`

---

## 6. Booking flow (summary → deep contract)

The 11 booking-flow endpoints are specified in full (payloads, concurrency, transactions) in [`booking-api-contract.md`](booking-api-contract.md) §4:

| Endpoint | Auth | Contract section |
|---|---|---|
| `GET /api/v1/seats?showtimeId=` | public | §4.1 seat map |
| `PUT /api/v1/seat-holds` | Bearer JWT | §4.6 upsert hold (TTL 600 s) |
| `GET /api/v1/seat-holds?showtimeId=` | Bearer JWT | §4.7 restore own hold |
| `DELETE /api/v1/seat-holds?showtimeId=` | Bearer JWT | §4.8 release hold |
| `GET /api/v1/combos` | public | §4.2 |
| `GET /api/v1/food-items?category=` | public | §4.3 |
| `GET /api/v1/food-categories` | public | §4.4 |
| `GET /api/v1/payment-methods` | public | §4.5 static catalog |
| `POST /api/v1/bookings` | Bearer JWT | §4.9 server-priced transaction |
| `GET /api/v1/bookings/:id` | Bearer **or** refresh cookie | §4.11 |
| `POST /api/v1/payments/:bookingId/pay` | Bearer JWT | §4.10 simulation |

---

## 7. Tickets

Ticket = entitlement (`ownerId`) issued by the pay transaction; the payer (`booking.userId`) owns the refund route. All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie) with owner-or-404 enforcement.

| Endpoint | Auth | Notes |
|---|---|---|
| `GET /api/v1/tickets/upcoming` | Bearer/cookie | current user's upcoming tickets, paginated (`page`/`limit`) |
| `GET /api/v1/tickets/past` | Bearer/cookie | past tickets, paginated |
| `GET /api/v1/tickets/:id` | Bearer/cookie | detail + QR payload |
| `GET /api/v1/tickets/:id/modify/eligible-showtimes` | Bearer/cookie | same-movie future showtimes inside the mutation window |
| `POST /api/v1/tickets/:id/transfer` | Bearer/cookie | body: recipient + seats (+ snacks flag); creates pending transfer |
| `DELETE /api/v1/tickets/:id/transfer` | Bearer/cookie | sender cancels the pending transfer |
| `POST /api/v1/tickets/transfers/:transferId/accept` | Bearer/cookie | recipient only |
| `POST /api/v1/tickets/transfers/:transferId/decline` | Bearer/cookie | recipient only |
| `PATCH /api/v1/tickets/:id/modify` | Bearer/cookie | new showtime and/or seats (window + availability enforced) |
| `POST /api/v1/tickets/:id/cancel` | Bearer/cookie | cancel + refund against the original booking payment |

Domain errors: `TICKET_NOT_ACTIVE`, `TRANSFER_NOT_PENDING`, `NOT_TRANSFER_RECIPIENT`, `MODIFICATION_NOT_ALLOWED`, `RECIPIENT_NOT_FOUND`, `REFUND_NOT_ALLOWED` (see §8).

---

## 8. Error code catalog

Error envelope: `{"error":{"code":"…","message":"…"}}`. Codes are defined in `src/common/constants/error-codes.ts`.

| Code | HTTP | Thrown when |
|---|---|---|
| `VALIDATION_ERROR` | 400 | DTO validation failure (global filter) or domain pre-check in `POST /bookings` |
| `UNAUTHORIZED` | 401 | missing/invalid/expired JWT; bad refresh token; wrong email/password on login (Nest `UnauthorizedException` → mapped) |
| `FORBIDDEN` | 403 | reviewing someone else's review (`ForbiddenException` → mapped) |
| `NOT_FOUND` | 404 | unknown resource (`NotFoundException` → mapped) or Prisma `P2025` (via `PrismaExceptionFilter`); foreign booking on `GET /bookings/:id` |
| `CONFLICT` | 409 | generic 409 without a domain code (status → code map) |
| `EMAIL_EXISTS` | 409 | `POST /auth/register` duplicate email |
| `ALREADY_REVIEWED` | 409 | second review for the same movie |
| `ALREADY_WISHLISTED` | 409 | second wishlist entry for the same movie (§5) |
| `SEAT_TAKEN` | 409 | seat-hold conflict or booking-create seat conflict (§6) |
| `BOOKING_EXPIRED` | 409 | pay attempt after the 10-minute payment window |
| `INVALID_STATE` | 409 | paying a non-`pending` booking; other illegal state transitions (§6) |
| `INTERNAL_SERVER_ERROR` | 500 | unexpected errors (status → code map) |
| `RATE_LIMITED` | 429 | throttler rejection (global 100 req/60 s/IP; stricter on `login`/`register`/`refresh`) |
| `TICKET_NOT_ACTIVE` | 409 | transfer/modify/cancel on a non-`active` or QR-revoked ticket |
| `TRANSFER_NOT_PENDING` | 409/404 | no pending transfer (cancel/accept/decline on settled or missing transfer) |
| `NOT_TRANSFER_RECIPIENT` | 403 | accept/decline by anyone but the recipient; sender-only cancel by others (`FORBIDDEN` family) |
| `MODIFICATION_NOT_ALLOWED` | 409 | transfer/modify/cancel inside 1 h of showtime; cross-movie modify |
| `RECIPIENT_NOT_FOUND` | 422 | transfer to a nonexistent user (ticket exists, recipient does not) |
| `REFUND_NOT_ALLOWED` | 409 | cancel/modify-downgrade with no original booking payment to refund against |
| `TICKET_NOT_ISSUED` | — | defined in constants but **not currently thrown** (issuance shares the pay transaction, so the state cannot occur) |
| `SERVICE_UNAVAILABLE` | 503 | Redis unreachable — every `/seat-holds*` endpoint fails fast with no DB fallback (`RedisService.run`); also `GET /health` when a probe fails (§9) |
| `UNKNOWN_ERROR` | other | any status not in the map |
| `INVALID_CREDENTIALS`, `USER_NOT_FOUND` | — | defined in constants but **not currently thrown** (login/users use `UNAUTHORIZED`/`NOT_FOUND` instead) |

---

## 9. Operations

### `GET /api/v1/health`

Public liveness/readiness probe (Terminus). `@Public()` by design so a load balancer can reach it without a token.

| Check | Probe |
|---|---|
| `database` | `PrismaHealthIndicator.pingCheck` (`SELECT 1`) |
| `redis` | `RedisService.ping()` (`PING`, 3 s timeout) |

The two dependencies are reported separately on purpose: the API stays up when Redis is down — only `/seat-holds*` and the response cache stop working — so a consumer that depends on those routes can watch `redis` on its own.

- **200** — every check passing. Body is the Terminus report (`{ status, info, error }`) inside the usual `{ data }` envelope.
- **503** `SERVICE_UNAVAILABLE` — one or more checks failing. Terminus throws `ServiceUnavailableException`, so the body is the normal error envelope; the failing indicator's details are logged server-side (`Health Check has failed!`) rather than returned.

Downstream semantics of `redis: down`: [`booking-api-contract.md`](booking-api-contract.md) §5.3 — seat holds fail fast with 503, the response cache degrades to a plain PostgreSQL query.

---

## Maintenance

> **Rule**: adding or changing an endpoint (route, DTO, response shape, error code) requires updating this file in the same change — Swagger only reflects request DTOs, not response shapes.
