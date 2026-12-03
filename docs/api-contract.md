# API Contract

Authoritative reference for every HTTP endpoint the backend exposes outside the booking flow.

- **Booking flow** (seats, seat holds, combos, food, bookings, payments) has a deeper spec: [`booking-api-contract.md`](booking-api-contract.md) — §5 below is only its endpoint summary.
- **Interactive reference**: Swagger UI at `http://localhost:8080/docs` (request DTOs are annotated; response shapes live in this document).
- **Frontend cross-check**: response shapes consumed by the client are mirrored in `../movie-ticket-booking-system-frontend/src/features/*/types.ts`.

## Contents

- [0. Conventions](#0-conventions)
- [1. Auth & User](#1-auth--user-6-endpoints)
- [2. Movie catalog](#2-movie-catalog-6-endpoints)
- [3. Cinemas & Showtimes](#3-cinemas--showtimes-5-endpoints)
- [4. Reviews](#4-reviews-9-endpoints)
- [5. Wishlist](#5-wishlist-3-endpoints)
- [6. Booking flow](#6-booking-flow-summary--deep-contract)
- [7. Tickets](#7-tickets)
- [8. Error code catalog](#8-error-code-catalog)
- [9. Operations](#9-operations)
- [10. Notifications](#10-notifications-3-endpoints)
- [11. Realtime (Socket.IO)](#11-realtime-socketio)
- [12. Admin management](#12-admin-management-crud-surface)
- [13. Contact](#13-contact)
- [Maintenance](#maintenance)

---

## 0. Conventions

### Base URL and envelope

- Base: `http://localhost:8080` — every route is prefixed with `/api/v1` (`main.ts` `setGlobalPrefix`).
- **Success**: normal application endpoints return HTTP 2xx with a single envelope. Explicit raw-response routes (for example, payment-provider IPN) are documented exceptions and may return 204 without a JSON body:

```json
{ "data": <payload>, "meta": { "…": "optional, only when the controller passes it" } }
```

`meta` is optional endpoint-specific metadata. It is used for pagination on list endpoints (including movies and tickets) and for contextual flags such as the payment-method demo-mode indicator. Most endpoints return only `data`; clients must not assume that metadata is pagination-only or that every response contains it.

- **Error**: 4xx/5xx with the error envelope — never both keys:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "human readable",
    "details": [
      {
        "code": "VALIDATION_ERROR",
        "message": "must be an email",
        "field": "email"
      }
    ]
  }
}
```

Produced by `HttpExceptionFilter` (generic `HttpException` → code mapped from status) and `PrismaExceptionFilter` (`P2002` → 409, `P2025` → 404). `AppException` carries an explicit domain code (see §6). Every response also carries an `X-Request-Id` header for log correlation; clients should preserve it when reporting an error. The request ID is a response header, not a duplicate field in the wire error envelope.

### Authentication modes

| Mode           | Endpoints                                                                                                                                   | Credentials                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **Public**     | everything in §2–§3, `GET /reviews`, `GET /reviews/filters`, auth endpoints, `GET /health` (§9)                                             | none                                  |
| **Bearer JWT** | `/user*`, `POST/PATCH/DELETE /reviews*`, `PUT /reviews/:id/vote`, all booking-flow endpoints (§6)                                           | `Authorization: Bearer <accessToken>` |
| **Read auth**  | `GET /reviews/me`, `GET /reviews/votes`, `GET /bookings/:id` (§6), all `/wishlist*` (§5), all `/tickets*` (§7), all `/notifications*` (§10) | Bearer **or** `refreshToken` cookie   |

Access tokens come from `POST /auth/login` / `POST /auth/refresh`; the refresh token travels only in an `HttpOnly` cookie. See [`docs/architecture.md`](architecture.md) §3 for the full session flow.

### Validation

- Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` — unknown fields are a 400 (not stripped); known fields are type-coerced (query strings → number/boolean) and validated.
- DTO validation failure → `400` with `code: "VALIDATION_ERROR"`, `message: "Validation failed"`, and `details[]` entries containing the field path and constraint message. Nested DTO paths use dot notation (for example `contact.email`).
- Path params typed with `ParseUUIDPipe` → invalid UUID is `400 VALIDATION_ERROR` (e.g. `GET /cinemas/:id`).

### Idempotency (`Idempotency-Key`)

Three mutations honour an optional `Idempotency-Key` header: `POST /bookings`, `POST /payments/:bookingId/create`, `POST /tickets/:id/cancel`. Without the header they behave exactly as before.

- The client generates **one key per user intent** (`crypto.randomUUID()` on the checkout/pay/cancel click) and reuses it for every retry of that intent — never per HTTP attempt.
- The first request stores the finished `{ data }` envelope for **24 h**, scoped to the user + route. A retry with the same key and the same request (route params, query and body, canonicalised by key order) replays that envelope with the route's own status code (a replayed create is still `201`) and the response header `Idempotency-Replayed: true`.
- Same key, different request body/params → `422 IDEMPOTENCY_KEY_REUSED` (a client bug: the key must identify exactly one intent).
- A duplicate that arrives while the first is still running → `409 IDEMPOTENCY_IN_PROGRESS`; retrying after it finishes replays the stored result. A key whose owner died (crash/timeout) is released for takeover after 30 s.
- A request that fails releases the key, so the client may retry the same intent (4xx business answers are not stored — they are cheap to reproduce).
- Keys are printable ASCII, 8–255 chars (`400 VALIDATION_ERROR` otherwise) and are purged by an hourly cron once expired. Provider webhooks are the exception by design: they carry the provider's signature and transaction id, so no client header is involved.

### Dates and times

- Responses: dates as ISO-8601 strings; showtime `date` as `YYYY-MM-DD`; times as `HH:MM` (24h) in the **cinema wall clock** (`Asia/Ho_Chi_Minh`) — `19:00` means 19:00 at the cinema, not a UTC instant. Real instants (`createdAt`, `expiresAt`, `usedAt`, …) are ISO-8601 UTC (`2026-10-18T12:34:56.000Z`).
- Requests: date query params are `YYYY-MM-DD` and mean the cinema calendar day (today's filter thresholds use the cinema zone, not the host timezone).

### Localization (`?lang=`)

- Catalog endpoints accept `?lang=en|vn` (optional, default `en`); unknown codes → `400 VALIDATION_ERROR`. Locale codes match the frontend (`en|vn` — note `vn`, not ISO `vi`).
- Translatable content lives in nullable `*_vi` columns; canonical columns are English. Reads fall back `requested → the other locale → canonical`, so untranslated content degrades to English instead of vanishing (`src/common/utils/locale.ts` `pickLocaleText`).
- Localized today: movie `synopsis`/`featuredLabel`/`featuredDescription`, genre/format/age-rating `name`, combo `name`/`description`, food item `name`, room `nameVi`/`roomNameVi` (canonical `name`/`roomName` stays English), review-filter labels, food-category labels, payment-method `name`/`description`, showtime-dates `dayOfWeek`, and notification notices (§10 — those are rendered from a stored `code` + params rather than `*_vi` columns).
- NOT localized (by design): codes/statuses/enums (stable English keys the FE maps — see §7), proper nouns (titles, people, cinemas), user content (reviews, contact), error `message` strings (English; clients must branch on `code`, never display `message`).
- `?lang=` is part of the URL, so the response cache partitions per language with no extra work.

---

## 1. Auth & User (11 endpoints)

> Email verification is a hard gate: `register` sends a verification mail and
> `login` rejects accounts whose `emailVerifiedAt` is NULL with `403
> EMAIL_NOT_VERIFIED`. Accounts predating the gate were backfilled
> (`email_verified_at = created_at`) and are unaffected. Auth mail is sent
> synchronously after the token row commits; the booking e-ticket goes through
> the `email_message` outbox drained by `EmailDispatchService` (architecture §5).
> All transactional mail renders in `vn` — `User` has no locale column and the
> product is VN-first.

### `POST /api/v1/auth/register`

|      |                                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------- |
| Auth | public                                                                                                                 |
| Body | `fullname` (string, min 2) · `email` (valid email) · `phone` (required, VN format `0xxxxxxxxx` or `+84xxxxxxxxx`) · `password` (min 8, ≥1 uppercase, ≥1 digit, ≥1 special `!@#$%^&*`) |

- `201` → `{"data":{"message":"User registered successfully"}}` — a VERIFY_EMAIL token (24 h) is stored hashed and the verification mail is sent after commit; the account stays unverified until the link is consumed.
- `409` → `EMAIL_EXISTS` (duplicate email)
- `400` → `VALIDATION_ERROR`

### `POST /api/v1/auth/login`

|      |                                             |
| ---- | ------------------------------------------- |
| Auth | public                                      |
| Body | `email` (valid email) · `password` (string) |

- `200` → `{"data":{"accessToken":"<jwt>","user":{…user shape below…}}}` plus `Set-Cookie: refreshToken=…; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=2592000`
- `401` → `UNAUTHORIZED` (unknown email or wrong password — message `"Invalid email or password"`)
- `403` → `EMAIL_NOT_VERIFIED` (password correct but `emailVerifiedAt` is NULL — the FE offers a resend)

**User shape** (everywhere user objects appear):

```json
{
  "id": "uuid",
  "name": "display name (DB column fullname)",
  "email": "user@example.com",
  "phone": "0901234567 | null",
  "dob": "1995-03-15T00:00:00.000Z | null",
  "avatarUrl": "https://… | null",
  "role": "USER | ADMIN",
  "emailVerified": true
}
```

`emailVerified` mirrors `user.email_verified_at IS NOT NULL`.

### `POST /api/v1/auth/google`

Google Sign-In (GIS credential flow — the FE renders Google's button and posts the ID-token `credential`; no OAuth redirect, no password).

|      |            |
| ---- | ---------- |
| Auth | public, throttled 10/min |
| Body | `credential` (string — the signed Google ID token JWT) |

- The token is verified against Google's JWKS (`https://www.googleapis.com/oauth2/v3/certs`): signature, `iss` (`accounts.google.com`), `aud` (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_IDS`) and `exp` — plus `email_verified === true` is required.
- `200` → same payload as `POST /auth/login` (`accessToken` + `user`, refresh cookie set). Resolution order: `user.google_sub` match → login; else verified email match → link `google_sub` (password login keeps working); else create a `USER` account (`emailVerifiedAt=now`, random unusable password hash — password login impossible until a reset).
- `400` → `VALIDATION_ERROR` (missing credential) · `401` → `INVALID_CREDENTIALS` (bad signature/expired/wrong audience/unverified Google email/endpoint not configured) · `403` → `ACCOUNT_BANNED` · `403` → `EMAIL_NOT_VERIFIED` (email matches an unverified password account — it must verify before linking) · `409` → `CONFLICT` (email already linked to a *different* Google `sub`) · `429` → throttled

### `POST /api/v1/auth/verify-email`

|      |            |
| ---- | ---------- |
| Auth | public     |
| Body | `token` (string, from the emailed link) |

- `200` → `{"data":{"message":"Email verified successfully"}}` — consumes a VERIFY_EMAIL token and stamps `email_verified_at` in one transaction. The same endpoint also consumes **VERIFY_NEW_EMAIL** tokens (issued by `PATCH /user/email`): it rewrites `user.email` to the token's stored `new_email`, stamps `email_verified_at` and revokes every live session — answer is `{"data":{"message":"Email updated successfully"}}`.
- `400` → `EMAIL_TOKEN_INVALID` (unknown, wrong-purpose, used or expired token — all answer the same; a VERIFY_NEW_EMAIL token without `new_email` answers the same) · `409` → `EMAIL_EXISTS` when the proven new address was claimed meanwhile (P2002 → global Prisma filter)

### `POST /api/v1/auth/resend-verification`

|      |            |
| ---- | ---------- |
| Auth | public, throttled 5/min |
| Body | `email` (valid email) |

- `200` → `{"data":{"message":"If the account exists and is unverified, a new verification email has been sent"}}` — **always** 200 (no account enumeration). Rotates unused VERIFY_EMAIL tokens and sends a fresh link only when the user exists and `emailVerifiedAt` is NULL.

### `POST /api/v1/auth/forgot-password`

|      |            |
| ---- | ---------- |
| Auth | public, throttled 5/min |
| Body | `email` (valid email) |

- `200` → `{"data":{"message":"If the account exists, a password reset email has been sent"}}` — **always** 200. Rotates RESET_PASSWORD tokens (1 h TTL) and mails `${FE_BASE_URL}/reset-password?token=…`.

### `POST /api/v1/auth/reset-password`

|      |            |
| ---- | ---------- |
| Auth | public, throttled 10/min |
| Body | `token` (string) · `password` (same rules as register) |

- `200` → `{"data":{"message":"Password updated successfully"}}` — consumes the token, writes the new bcrypt hash and revokes every live refresh token in ONE transaction (a stolen session dies with the reset).
- `400` → `EMAIL_TOKEN_INVALID` · `VALIDATION_ERROR`

### `POST /api/v1/auth/refresh`

|      |                            |
| ---- | -------------------------- |
| Auth | `refreshToken` cookie only |
| Body | none                       |

- `200` → same payload as login **plus rotation**: old DB token is revoked, a new refresh token is issued and re-set as cookie.
- `401` → `UNAUTHORIZED` — missing cookie, unknown token, `revoked`, or expired.

### `POST /api/v1/auth/logout`

|      |                                                           |
| ---- | --------------------------------------------------------- |
| Auth | `refreshToken` cookie (optional — logout always succeeds) |
| Body | none                                                      |

- `200` → `{"data":{"message":"Logged out successfully"}}` + cookie cleared. Revokes the DB token.

### `GET /api/v1/user`

|      |            |
| ---- | ---------- |
| Auth | Bearer JWT |

- `200` → `{"data":<user shape>}`
- `401` → `UNAUTHORIZED` · `404` → `NOT_FOUND` (id no longer exists)

### `PATCH /api/v1/user`

|      |                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------- |
| Auth | Bearer JWT                                                                                                |
| Body | all optional: `fullname` (min 2) · `phone` (string) · `dob` (`YYYY-MM-DD`) — omitted fields are untouched |

- `200` → `{"data":<user shape>}` (updated)
- `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR`

### `PATCH /api/v1/user/password`

Change the account password. Proves the current password, writes the new bcrypt hash and revokes every live refresh token in ONE transaction — every device is logged out, same contract as `POST /auth/reset-password`.

|      |                                                                                              |
| ---- | -------------------------------------------------------------------------------------------- |
| Auth | Bearer JWT                                                                                   |
| Body | `currentPassword` (string, required) · `newPassword` (register rules: 8+, upper, digit, special) |

- `200` → `{"data":{"message":"Password updated successfully"}}`
- `401` → `INVALID_CREDENTIALS` (wrong current password) · `400` → `VALIDATION_ERROR` · `404` → `NOT_FOUND`

### `PATCH /api/v1/user/email`

Start an email change — step 1 of 2. Proves the account password, rotates live VERIFY_NEW_EMAIL tokens and mails a verification link to the **new** address (only its owner can finish). The account's `email` is untouched until `POST /auth/verify-email` consumes the token.

|      |                                                          |
| ---- | -------------------------------------------------------- |
| Auth | Bearer JWT                                               |
| Body | `newEmail` (valid email) · `password` (current password) |

- `200` → `{"data":{"message":"Verification link sent to the new email address"}}` — always 200 once the password checks out, even if the mail send fails (token is already committed; resend via a second call)
- `400` → `VALIDATION_ERROR` (new email equals the current one) · `401` → `INVALID_CREDENTIALS` · `404` → `NOT_FOUND` · `409` → `EMAIL_EXISTS` (address taken)

### `GET /api/v1/user/search`

Exact-email recipient lookup for ticket transfer — the transferor confirms who receives the ticket before `POST /tickets/:id/transfer`.

|       |                                                                  |
| ----- | ---------------------------------------------------------------- |
| Auth  | Bearer JWT **or** refresh cookie (`@Public()` + `ReadAuthGuard`) |
| Query | `email` (valid email, required)                                  |

- `200` → `{"data":{"id":"…","name":"Nguyen Van B","email":"b@example.com","avatarUrl":null}}`
- `404` → `NOT_FOUND` — no such email **or** the requester's own email (owner-or-404: never leaks account existence, blocks self-transfer)
- `400` → `VALIDATION_ERROR` (missing/malformed email) · `401` → `UNAUTHORIZED`

---

## 2. Movie catalog (6 endpoints)

### Admin movie research

`GET /api/v1/admin/movie-research/candidates?status=pending` returns up to 100 candidates from TMDB; `GET /api/v1/admin/movie-research/runs` returns the latest 10 jobs; `GET /api/v1/admin/movie-research/models` lists free OpenRouter models for the run picker (cached 10 min). `POST /api/v1/admin/movie-research/runs` accepts `{ "model"?: string }` and starts an asynchronous discovery run; `POST /api/v1/admin/movie-research/runs/:id/pause|resume|stop` controls the single in-flight run (statuses `running | paused | completed | failed | stopped`, live counters on `processed`/`discovered`/`enriched`). `PATCH /api/v1/admin/movie-research/candidates/:id` accepts `{ "status": "pending" | "rejected" }`. `POST /api/v1/admin/movie-research/candidates/:id/import` creates the movie through the regular movie service and links the candidate. Every endpoint requires the `ADMIN` role. The daily job runs at 06:00 Asia/Bangkok when `MOVIE_RESEARCH_ENABLED=true`.

### `GET /api/v1/movies`

|      |        |
| ---- | ------ |
| Auth | public |

Query parameters (all optional):

| Param                         | Type                                      | Notes                                                                                                                                                                                             |
| ----------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lang`                        | `en` \| `vn`, default `en`                | response language for localizable content (§0 Localization)                                                                                                                                       |
| `featured`                    | boolean-ish                               | only the exact string `"true"` enables it; returns the featured list with `meta: {}`                                                                                                              |
| `status`                      | `now_showing` \| `coming_soon` \| `ended` |                                                                                                                                                                                                   |
| `search`                      | string                                    | matches title, director, synopsis (both locales) or genre name (both locales), case-insensitive                                                                                                   |
| `genres`                      | string                                    | comma-separated names, e.g. `Action,Sci-Fi` — canonical or Vietnamese names both match                                                                                                            |
| `ratingMin` / `ratingMax`     | number 0–10                               | inclusive window on `rating` (e.g. `ratingMin=4.5&ratingMax=9`); a bound means "the movie has a score", so unreviewed movies (`rating: null`) drop out; `0` and `10` are real bounds, not "unset" |
| `ageRating`                   | string                                    | e.g. `PG-13`                                                                                                                                                                                      |
| `durationMin` / `durationMax` | int ≥ 0                                   | inclusive minutes                                                                                                                                                                                 |
| `format`                      | string                                    | movie must have ≥1 showtime with this format (e.g. `IMAX`)                                                                                                                                        |
| `releaseFrom` / `releaseTo`   | `YYYY-MM-DD`                              | inclusive release window                                                                                                                                                                          |
| `page`                        | int 1–50, default `1`                     |                                                                                                                                                                                                   |
| `limit`                       | int ≥ 1, default `12`                     |                                                                                                                                                                                                   |

Each `*Min`/`*Max` pair (`ratingMin`/`ratingMax`, `durationMin`/`durationMax`, `releaseFrom`/`releaseTo`) is an inclusive range: both bounds are optional, and a lower bound **greater than** its upper bound is a `400` (`ratingMax must be greater than or equal to ratingMin`). The old single-bound `?rating=` param was removed — unknown query params are rejected by `forbidNonWhitelisted`, so a client still sending `rating` gets a `400`.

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

`rating` is `number | null` (DB stores `Decimal(3,1)`): the average of the movie's non-deleted reviews, or `null` when it has none — there is no editorial fallback, so every score on screen came from a review. Every read path uses this single field (hero, cards, `ratingMin/Max`), and `null` means "not rated yet": consumers hide the score instead of printing `0`. `review.rating` is 1–10 (same scale).

### `GET /api/v1/movies/:slug`

|       |                                    |
| ----- | ---------------------------------- |
| Auth  | public                             |
| Path  | `slug` — unique movie slug         |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":<movie item>}` with `synopsis`/`director`/`language`/`cast` populated
- `404` → `NOT_FOUND` · `400` → `VALIDATION_ERROR`

### `GET /api/v1/movies/:slug/related`

|       |                                                               |
| ----- | ------------------------------------------------------------- |
| Auth  | public                                                        |
| Path  | `slug` — unique movie slug                                    |
| Query | `lang` (optional, §0 Localization), `limit` (1–12, default 6) |

- `200` → `{"data":[<movie item>, …]}` ranked by shared genre count desc, then same status, then rating desc, then release date desc; excludes the source movie and any `ended` movie (candidates are over-fetched ×4 because Prisma cannot ORDER BY an aggregate count of shared join rows).
- `404` → `NOT_FOUND` · `400` → `VALIDATION_ERROR` (bad `limit`)

### `GET /api/v1/genres` · `GET /api/v1/formats` · `GET /api/v1/age-ratings`

|       |                                    |
| ----- | ---------------------------------- |
| Auth  | public                             |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":[{"id":"uuid","name":"Action"}, …]}` — active rows, ordered by `sortOrder` then `name`; `name` resolves per `lang`.
- `formats`: `2D`, `IMAX`, `4DX`; `age-ratings`: `P`, `PG-13`, `R`, `NC-17` (seeded lookups).

---

## 3. Cinemas & Showtimes (5 endpoints)

### `GET /api/v1/cinemas`

|      |        |
| ---- | ------ |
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
      "rooms": [{ "id": "uuid", "name": "Room 1", "nameVi": "Phòng 1" }]
    }
  ]
}
```

### `GET /api/v1/cinemas/:id`

|      |             |
| ---- | ----------- |
| Auth | public      |
| Path | `id` (UUID) |

- `200` → `{"data":<cinema object above>}`
- `404` → `NOT_FOUND` · `400` → invalid UUID

### `GET /api/v1/showtimes`

|      |        |
| ---- | ------ |
| Auth | public |

| Param       | Required | Notes                |
| ----------- | -------- | -------------------- |
| `movieSlug` | ✅       | unknown slug → `404` |
| `date`      | ✅       | `YYYY-MM-DD`         |
| `cinemaId`  | —        | UUID filter          |

- `200` → grouped by cinema:

```json
{
  "data": {
    "date": "2026-10-07",
    "movie": {
      "id": "uuid",
      "title": "…",
      "slug": "…",
      "posterUrl": "…",
      "duration": 149,
      "ageRating": "PG-13"
    },
    "cinemas": [
      {
        "id": "uuid",
        "name": "…",
        "address": "…",
        "badge": "…",
        "showtimes": [
          {
            "id": "uuid",
            "startTime": "13:30",
            "endTime": "16:00",
            "format": "2D",
            "roomId": "uuid",
            "roomName": "Room 1",
            "roomNameVi": "Phòng 1",
            "isAvailable": true
          }
        ]
      }
    ]
  }
}
```

`isAvailable` = start time is still in the future (computed, not stored).

- `404` → `NOT_FOUND` (movie) · `400` → `VALIDATION_ERROR`

### `GET /api/v1/showtimes/dates`

|        |                                                            |
| ------ | ---------------------------------------------------------- |
| Auth   | public                                                     |
| Params | `movieSlug` (required), `lang` (optional, §0 Localization) |

- `200` → `{"data":[{"date":"2026-10-07","dayOfWeek":"Wed","day":7,"month":10,"hasShowtimes":true}, …]}` — only dates **≥ today** (cinema zone) that have showtimes. `dayOfWeek` is the locale short token, uppercased by the client (`FRI` / `TH 6`).
- `404` → `NOT_FOUND` (movie)

### `GET /api/v1/showtimes/:id`

|      |             |
| ---- | ----------- |
| Auth | public      |
| Path | `id` (UUID) |

- `200` →

```json
{
  "data": {
    "id": "uuid",
    "date": "2026-10-07",
    "startTime": "13:30",
    "endTime": "16:00",
    "format": "2D",
    "isAvailable": true,
    "movie": {
      "id": "uuid",
      "title": "…",
      "slug": "…",
      "posterUrl": "…",
      "duration": 149,
      "ageRating": "…"
    },
    "cinema": { "id": "uuid", "name": "…", "address": "…", "badge": "…" },
    "room": { "id": "uuid", "name": "Room 1", "nameVi": "Phòng 1" }
  }
}
```

- `404` → `NOT_FOUND` · `400` → invalid UUID

---

## 4. Reviews (9 endpoints)

### `GET /api/v1/reviews/me`

|       |                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| Auth  | Bearer/cookie (always the current user's rows)                                                                                |
| Query | `skip` (default `0`) · `limit` 1–20 (default `10`) · `sort` (`recent` default \| `helpful` \| `highest` \| `lowest`) · `lang` |

- `200` → `{"data":{"reviews":[{"id":"uuid","rating":8,"comment":"…","createdAt":"2026-10-01T10:00:00.000Z","movie":{"id":"uuid","slug":"…","title":"…","genre":"Sci-Fi","src":"https://…","posterUrl":"https://…"}}],"total":3}}` (`genre` localized per `lang` with EN fallback; `rating` is 1–10)

### `GET /api/v1/reviews/filters`

|       |                                    |
| ----- | ---------------------------------- |
| Auth  | public                             |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":[{"key":"recent","label":"Recent"},{"key":"helpful","label":"Most Helpful"},{"key":"highest","label":"Highest Rated"},{"key":"lowest","label":"Lowest Rated"}]}` (labels resolve per `lang`; `helpful` ranks by `upvote_count` desc, ties newest first)

### `GET /api/v1/reviews`

|      |        |
| ---- | ------ |
| Auth | public |

| Param       | Required | Notes                                                                                                    |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `movieSlug` | ✅       | unknown slug → `404`                                                                                     |
| `skip`      | —        | int ≥ 0, default `0`                                                                                     |
| `limit`     | —        | int 1–20, default `10`                                                                                   |
| `sort`      | —        | `recent` (default) \| `helpful` (upvotes desc) \| `highest` \| `lowest`                                  |
| `lang`      | —        | `en` (default) \| `vn`; accepted for catalog-wide uniformity, the review payload itself is not localized |

- `200` →

```json
{
  "data": {
    "reviews": [
      {
        "id": "uuid",
        "userId": "uuid",
        "rating": 5,
        "comment": "…",
        "upvoteCount": 7,
        "downvoteCount": 1,
        "createdAt": "2026-10-01T09:00:00.000Z",
        "user": { "id": "uuid", "name": "…", "avatarUrl": "https://… | \"\"" }
      }
    ],
    "total": 12,
    "ratingSummary": {
      "average": 8.3,
      "total": 12,
      "ratingSummary": [
        { "stars": 10, "count": 2 },
        { "stars": 9, "count": 3 },
        { "stars": 8, "count": 4 },
        { "stars": 7, "count": 1 },
        { "stars": 6, "count": 1 },
        { "stars": 5, "count": 1 },
        { "stars": 4, "count": 0 },
        { "stars": 3, "count": 0 },
        { "stars": 2, "count": 0 },
        { "stars": 1, "count": 0 }
      ]
    }
  }
}
```

(`comment` and `avatarUrl` are `""` when the DB value is null; `ratingSummary` has exactly 10 entries, stars 10→1, and `average` is on the same 0–10 scale as `movie.rating`.)

`upvoteCount`/`downvoteCount` are denormalized columns recomputed from `review_vote` inside the vote transaction. This route is cached and anonymous, so it never carries `myVote` — the caller's own side comes from `GET /reviews/votes`.

### `GET /api/v1/reviews/votes`

The caller's own votes for one movie, every list page in a single read (the detail list pages client-side).

|       |                                                                                |
| ----- | ------------------------------------------------------------------------------ |
| Auth  | Bearer/cookie (`@Public` + `ReadAuthGuard`, always scoped to the current user) |
| Query | `movieSlug` (required)                                                         |

- `200` → `{"data":{"votes":[{"reviewId":"uuid","value":"up"}]}}` (`value`: `up` \| `down`; reviews the caller skipped are absent — untested ids mean "no vote")
- `404` → `NOT_FOUND` (unknown slug) · `401` → `UNAUTHORIZED`

### `PUT /api/v1/reviews/:reviewId/vote`

Sets the caller's vote to an explicit side — the body carries the **desired end state**, not a toggle, so a retried request is idempotent (switching `up` → `down` overwrites the row; re-sending the same side keeps it).

|      |                         |
| ---- | ----------------------- |
| Auth | Bearer JWT              |
| Path | `reviewId` (UUID)       |
| Body | `value`: `up` \| `down` |

- `200` → `{"data":{"reviewId":"uuid","upvoteCount":8,"downvoteCount":1,"myVote":"up"}}` (tallies are recomputed from the rows, never a `+1`)
- `403` → `SELF_VOTE` (the caller wrote the review) · `404` → `NOT_FOUND` · `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR` (bad value / UUID)

### `DELETE /api/v1/reviews/:reviewId/vote`

Clears the caller's vote; repeating it is a no-op. Same response shape as `PUT`, with `myVote: null`.

- `403` → `SELF_VOTE` · `404` → `NOT_FOUND` · `401` → `UNAUTHORIZED`

Votes invalidate only the `reviews` cache namespace (the movie score is the review average — a vote never moves it), and no notification is sent to the author.

### `POST /api/v1/reviews`

|      |                                                                                              |
| ---- | -------------------------------------------------------------------------------------------- |
| Auth | Bearer JWT                                                                                   |
| Body | `movieSlug` (string) · `rating` (int 1–10) · `comment` (string, trimmed, non-empty, max 500) |

- `201` → `{"data":<review object>}`
- `409` → `ALREADY_REVIEWED` (one review per user per movie — unique constraint)
- `404` → `NOT_FOUND` (movie) · `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR`

### `PATCH /api/v1/reviews/:reviewId`

|      |                                                                               |
| ---- | ----------------------------------------------------------------------------- |
| Auth | Bearer JWT, **owner only**                                                    |
| Path | `reviewId` (UUID)                                                             |
| Body | at least one of `rating` (int 1–10) · `comment` (trimmed, non-empty, max 500) |

- `200` → `{"data":<review object>}`
- `400` → `VALIDATION_ERROR` (neither field supplied / invalid UUID)
- `403` → `FORBIDDEN` (not the owner) · `404` → `NOT_FOUND` · `401` → `UNAUTHORIZED`

### `DELETE /api/v1/reviews/:reviewId`

|      |                                                       |
| ---- | ----------------------------------------------------- |
| Auth | Bearer JWT — **owner hard-delete, ADMIN soft-delete** |
| Path | `reviewId` (UUID)                                     |

Branches by identity: the **owner** deleting their own review hard-deletes (the row and its `userId+movieId` unique slot disappear — they may write a new review). An **ADMIN** deleting someone else's review stamps `deleted_at` (moderation soft delete — restorable) instead. Any non-owner non-admin → `403 FORBIDDEN`.

- `200` → `{"data":{"id":"<reviewId>","deleted":true}}`
- `403` → `FORBIDDEN` · `404` → `NOT_FOUND` · `401` → `UNAUTHORIZED`

### `GET /api/v1/admin/reviews` — ADMIN

Admin review table: every review — live and soft-deleted — paginated (`page`/`limit`, meta envelope like `/admin/users`), each row carrying the author card (`user.id/fullname/email/avatarUrl`), the movie card, `deletedAt` and the denormalized vote tallies.

- Query: `lang`, `page`, `limit` (≤50), `search` (author name/email, movie title or comment — insensitive contains), `movieSlug`, `userId`, `rating` (1–10), `status` (`all` default | `live` | `deleted`), `sort` (`recent` default | `highest` | `lowest` | `helpful`)
- `200` → `{"data":{"reviews":[<admin review row>]}, "meta":{pagination}}`
- `403` → user role — requires `@Roles('ADMIN')`

### `GET /api/v1/admin/reviews/deleted` — ADMIN

Moderation queue: every soft-deleted review (`deleted_at IS NOT NULL`), newest stamp first, with the same movie-card shape as `GET /reviews/me`.

- `200` → `{"data":{"reviews":[<my-review card>], "total":<n>}}` (query: `lang`, pagination)
- `403` → user role — requires `@Roles('ADMIN')`

### `PATCH /api/v1/admin/reviews/:reviewId/restore` — ADMIN

Undeletes a soft-deleted review (clears `deleted_at`).

- `200` → `{"data":<review object>}`
- `404` → `NOT_FOUND` (unknown or owner-hard-deleted id) · `409` → `INVALID_STATE` (the row is not soft-deleted)

---

## 5. Wishlist (3 endpoints)

All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie), always scoped to the current user — a wishlist entry is inherently owned, so there is no 403 path.

### `GET /api/v1/wishlist`

|       |                                    |
| ----- | ---------------------------------- |
| Auth  | Bearer/cookie                      |
| Query | `lang` (optional, §0 Localization) |

- `200` → `{"data":[{ "movieId":"uuid", "addedAt":"2026-10-01T10:00:00.000Z", "movie":{ "id":"uuid", "slug":"…", "title":"…", "genre":"Sci-Fi", "genres":["Sci-Fi"], "rating":8.7, "duration":169, "src":"https://…", "posterUrl":"https://…", "status":"now_showing", "ageRating":"PG-13", "releaseDate":"2014-11-07" } }]}` (newest first; `genre` localized per `lang` with EN fallback, `status` ∈ `now_showing` | `coming_soon` | `ended`)

### `POST /api/v1/wishlist/:movieId`

|      |                  |
| ---- | ---------------- |
| Auth | Bearer/cookie    |
| Path | `movieId` (UUID) |

- `201` → `{"data":<wishlist item>}`
- `409` → `ALREADY_WISHLISTED` (composite PK — the FE only POSTs unliked ids, so this surfaces on double-tap races)
- `404` → `NOT_FOUND` (movie) · `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR` (non-UUID)

### `DELETE /api/v1/wishlist/:movieId`

|      |                  |
| ---- | ---------------- |
| Auth | Bearer/cookie    |
| Path | `movieId` (UUID) |

- `200` → `{"data":{"movieId":"<movieId>","deleted":true}}`
- `404` → `NOT_FOUND` (movie not in wishlist) · `401` → `UNAUTHORIZED`

---

## 6. Booking flow (summary → deep contract)

The 11 booking-flow endpoints are specified in full (payloads, concurrency, transactions) in [`booking-api-contract.md`](booking-api-contract.md) §4:

| Endpoint                                               | Auth                                     | Contract section                                                                                        |
| ------------------------------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/seats?showtimeId=`                        | public                                   | §4.1 seat map                                                                                           |
| `PUT /api/v1/seat-holds`                               | Bearer JWT                               | §4.6 upsert hold (TTL 600 s; a partial SweetBox cell → `400 VALIDATION_ERROR`)                          |
| `GET /api/v1/seat-holds?showtimeId=`                   | Bearer JWT                               | §4.7 restore own hold                                                                                   |
| `DELETE /api/v1/seat-holds?showtimeId=`                | Bearer JWT                               | §4.8 release hold                                                                                       |
| `GET /api/v1/combos`                                   | public                                   | §4.2                                                                                                    |
| `GET /api/v1/food-items?category=`                     | public                                   | §4.3                                                                                                    |
| `GET /api/v1/food-categories`                          | public                                   | §4.4                                                                                                    |
| `GET /api/v1/payment-methods`                          | public                                   | §4.5 catalog read from the `payment_method` table (`enabled` computed per mode)                         |
| `POST /api/v1/bookings`                                | Bearer JWT                               | §4.9 server-priced transaction (`Idempotency-Key` supported)                                            |
| `GET /api/v1/bookings/:id`                             | Bearer **or** refresh cookie             | §4.11                                                                                                   |
| `POST /api/v1/payments/:bookingId/create`              | Bearer JWT                               | open a payment intent — returns the QR the app renders itself (`Idempotency-Key` supported) — §4.12     |
| `GET /api/v1/payments/:bookingId/intent`               | Bearer JWT                               | current intent (survives a reload; never mints a charge) — §4.13                                        |
| `POST /api/v1/payments/:bookingId/sync`                | Bearer JWT                               | reconcile the attempt with the provider when the webhook never arrived — §4.15                          |
| `POST /api/v1/payments/:bookingId/simulate`            | Bearer JWT                               | **demo only** — mint a _signed_ provider IPN for the open intent and run the real webhook path — §4.14  |
| `POST /api/v1/payments/ipn/:provider`                  | provider signature (public, unthrottled) | webhook: verify → capture → settle **or** refund; answers `204` with **no** `{ data }` envelope — §4.16 |
| `GET /api/v1/payments/ipn/:provider`                   | provider signature (public, unthrottled) | same webhook for GET-style providers (VNPay): query params in, ack `200 {"RspCode":"00","Message":"Confirm Success"}` — §4.16 |
| `POST /api/v1/payments/:bookingId/pay`                 | Bearer JWT                               | §4.10 legacy 50/50 simulation — single-settle, a repeated submit replays the settled result             |
| `POST /api/v1/payments/transfers/:transferId/create`   | Bearer JWT                               | open the recipient's charge for an accepted transfer (`Idempotency-Key` supported) — §7.4               |
| `GET /api/v1/payments/transfers/:transferId/intent`    | Bearer JWT                               | current transfer intent (survives a reload; `404` = never opened) — §7.4                                |
| `POST /api/v1/payments/transfers/:transferId/simulate` | Bearer JWT                               | **demo only** — signed provider IPN for the transfer attempt — §7.4                                     |
| `POST /api/v1/payments/transfers/:transferId/sync`     | Bearer JWT                               | reconcile the transfer attempt with the provider — §7.4                                                 |

---

## 7. Tickets

Ticket = entitlement (`ownerId`) issued by the pay transaction; the payer (`booking.userId`) owns the refund route. All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie) with owner-or-404 enforcement — except `GET /tickets/:id`, which is readable by the owner **or** the recipient of the ticket's one open transfer (a pending recipient needs the movie/seats/price to decide).

| Endpoint                                             | Auth                           | Notes                                                                                                                                                                                                    |
| ---------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/tickets/upcoming`                       | Bearer/cookie                  | current user's upcoming tickets, paginated (`page`/`limit`)                                                                                                                                              |
| `GET /api/v1/tickets/past`                           | Bearer/cookie                  | past tickets — own history **plus** tickets transferred away, paginated                                                                                                                                  |
| `GET /api/v1/tickets/:id`                            | Bearer/cookie                  | detail + QR payload; owner, pending transfer recipient **or** settled transfer sender                                                                                                                    |
| `GET /api/v1/tickets/:id/modify/eligible-showtimes`  | Bearer/cookie                  | same-movie, same-cinema showtimes still outside the change window; each row carries `requiresSeatSelection`; `?lang=` localizes `format`                                                                 |
| `POST /api/v1/tickets/:id/transfer`                  | Bearer/cookie                  | body: `{recipientEmail}` — opens a **whole-ticket** offer priced at `Booking.totalPrice` (one open per ticket, DB-enforced by a partial unique index, so a lost race also answers 409 `CONFLICT`) — §7.4 |
| `DELETE /api/v1/tickets/:id/transfer`                | Bearer/cookie                  | sender withdraws the offer (refused while the recipient's checkout is live: `TRANSFER_PAYMENT_IN_PROGRESS`)                                                                                              |
| `POST /api/v1/tickets/transfers/:transferId/accept`  | Bearer/cookie                  | recipient only; re-checks the mutation window; moves the deal to `awaiting_payment` — §7.4                                                                                                               |
| `POST /api/v1/tickets/transfers/:transferId/decline` | Bearer/cookie                  | recipient only (`pending` or `awaiting_payment`; a pending attempt is expired)                                                                                                                           |
| `PATCH /api/v1/tickets/:id/modify`                   | Bearer/cookie                  | same-price change only (showtime in the same cinema and/or same-type seat swap); delta must be 0 — §7.2                                                                                                  |
| `POST /api/v1/tickets/:id/cancel`                    | Bearer/cookie                  | cancel + refund **the full amount paid** against the original booking payment, until the 2 h cutoff (`Idempotency-Key` supported) — §7.3                                                                 |
| `POST /api/v1/admin/tickets/check-in`                | Bearer JWT + `@Roles('ADMIN')` | gate scan — verify the QR payload and mark the ticket `used` (see below)                                                                                                                                 |
| `POST /api/v1/admin/tickets/:id/check-in`             | Bearer JWT + `@Roles('ADMIN')` | manual check-in by ticket id — same gates as the QR scan, minus signature verification                                                                                                                     |
| `POST /api/v1/admin/tickets/:id/cancel`               | Bearer JWT + `@Roles('ADMIN')` | staff cancel — revokes the entitlement, frees seats, refunds the current owner (`Refund.reason = admin_cancelled`); skips the owner check and the 2 h window (`Idempotency-Key` supported)                  |
| `GET /api/v1/admin/tickets`                           | Bearer **or** refresh cookie   | admin ticket table — `status`/`dateFrom`/`dateTo`/`ownerSearch` (owner or buyer), paginated; rows carry owner + buyer + showtime context                                                                   |
| `GET /api/v1/admin/tickets/:id`                       | Bearer **or** refresh cookie   | admin ticket detail — owner, booking core (same shape as `GET /tickets/:id`'s booking half) and full transfer history with per-deal payments; the QR credential is never selected                        |

`GET /tickets/:id` is view-dependent — the same ticket returns different transfer data depending on who asks:

| Field                          | Owner                                                                         | Open-transfer recipient                                     | Settled-transfer sender                  |
| ------------------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------- |
| `viewerRole`                   | `"owner"`                                                                     | `"recipient"`                                               | `"sender"`                               |
| `qrToken` (raw credential)     | the token **while the ticket is usable** (`active`, not revoked), else `null` | `null`                                                      | `null`                                   |
| `qrCode` (signed scan payload) | `ticketId.qrToken.signature` under the same rule, else omitted                | omitted                                                     | omitted                                  |
| `pendingTransfer`              | `{id, status, recipientId, recipient, amount, paymentExpiresAt, createdAt}`   | `null`                                                      | `null`                                   |
| `incomingTransfer`             | `null`                                                                        | `{id, status, sender, amount, paymentExpiresAt, createdAt}` | `null`                                   |
| `transferredAway`              | `null`                                                                        | `null`                                                      | `{id, recipient, amount, transferredAt}` |

`status` is `pending` (the recipient has not answered) or `awaiting_payment` (they accepted and owe `amount`); a settled or closed deal is not an open transfer, so both fields go `null`. `amount` is frozen when the offer is created and `paymentExpiresAt` is `null` until the accept — a new payment attempt never extends it (§7.4). `incomingTransfer` is only filled when the viewer is the open row's `recipientId` — the current holder can re-list the ticket, and that new deal is not the previous sender's business.

The scan credential is only issued when it could actually be scanned: owner **and** `status = 'active'` **and** `revokedAt IS NULL`. A `used`, `expired`, `refunded` or `cancelled` ticket — and one whose QR is revoked by an open transfer — returns `qrToken: null` and no `qrCode`, so the frontend never renders a dead QR the gate would reject.

`recipient`/`sender` are `{id, name, email, avatarUrl}` (`fullname` renamed to `name`). Any other viewer gets a 404, so the ticket is never leaked.

List summaries are leaner: each `GET /tickets/upcoming` / `GET /tickets/past` row carries two transfer fields — `pendingTransfer: {id, recipientName} | null`, the **viewer's own** open transfer on the ticket (the DB enforces at most one; `null` when the ticket is free or the row is one the viewer transferred away, whose new owner's transfers are none of the viewer's business), and `transfer: {direction: "sent" | "received", counterpartyName} | null`, a **settled** transfer the viewer was party to (`null` when the ticket was never transferred for them). They feed the card's "transfer pending" pill and the past-card provenance without a follow-up request; only the counterparty's name is exposed on a list.

Because a settled transfer moves `Ticket.ownerId`, `GET /tickets/past` is not owner-only: it returns the viewer's own tickets **plus** every ticket they transferred away (an accepted transfer with `senderId = viewer` — indexed by `TicketTransfer @@index([senderId])`, and `some` compiles to an `IN (subquery)`, so a ticket matched by both arms comes back once). Those rows answer with `transfer.direction = "sent"` from the moment the recipient accepts, before the showtime ends. The detail read mirrors that: `GET /tickets/:id` accepts three viewers — the owner, the recipient of an **open** offer, and the **sender of a settled** offer (`viewerRole: "sender"`, `transferredAway` filled, no credential, no actions) — so a past card can link straight to the ticket's history page. Everyone else still gets a 404. `GET /tickets/upcoming` stays the owned set: a ticket you gave away is not yours to use.

Domain errors: `TICKET_NOT_ACTIVE`, `TICKET_TRANSFER_PENDING`, `TRANSFER_NOT_PENDING`, `TRANSFER_PAYMENT_IN_PROGRESS`, `NOT_TRANSFER_RECIPIENT`, `MODIFICATION_NOT_ALLOWED`, `MODIFICATION_REQUIRES_PAYMENT`, `MODIFICATION_LIMIT_REACHED`, `MODIFICATION_SEAT_COUNT_MISMATCH`, `RECIPIENT_NOT_FOUND`, `REFUND_NOT_ALLOWED`, plus the check-in codes in §7.1 (see §8).

Three preambles guard a mutation, and they differ by what the operation has to survive:

| Guard                      | Answers                                                                | Used by                                              |
| -------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------- |
| `requireOwnedTicket`       | exists + mine (`404`)                                                  | cancel a pending transfer (it revoked the QR itself) |
| `requireActiveOwnedTicket` | … + `active` and not revoked (`TICKET_NOT_ACTIVE`)                     | transfer create, cancel + refund, check-in           |
| `requireModifiableTicket`  | … + no open transfer (`TICKET_TRANSFER_PENDING`), then the active rule | modify (PATCH + eligible-showtimes)                  |

`TICKET_TRANSFER_PENDING` exists because opening a transfer **revokes** the ticket's QR: reporting `TICKET_NOT_ACTIVE` would be true but useless. The modify path rejects instead of auto-cancelling the offer — the sender's recipient decision is not the caller's to discard.

### 7.1 `POST /api/v1/admin/tickets/check-in`

Gate scanner endpoint. **Not** `@Public()`: the global auth guard requires a Bearer access token and `@Roles('ADMIN')` rejects non-staff callers (401 vs 403). The refresh cookie alone is not enough — check-in is the one ticket route that is JWT-only.

Request:

```json
{ "payload": "c1f0….a9e2….8b71…" }
```

`payload` is the opaque QR content already rendered by the frontend: `ticketId.qrToken.signature` (HMAC-SHA256 with `TICKET_QR_SECRET`). The scanner never splits it; `TicketQrService.verifyQrScanPayload` authenticates the signature and the service timing-safe-compares the embedded token against the stored `qrToken`.

201 payload (`data`):

```json
{
  "ticketId": "…",
  "bookingId": "…",
  "status": "used",
  "usedAt": "2026-10-18T12:34:56.000Z",
  "ownerName": "Nguyen Van A",
  "movieTitle": "Dune: Part Two",
  "cinemaName": "PrimeSeat Landmark",
  "roomName": "Room 3",
  "roomNameVi": "Phòng 3",
  "format": "2D",
  "date": "2026-10-18",
  "startTime": "19:00",
  "endTime": "21:00",
  "seatLabels": ["H(7-8)", "H(7-8)"]
}
```

Decision order: signature (`INVALID_QR`, 400) → ticket exists (404) → stored token matches (`INVALID_QR`) → booking `paid` (`INVALID_STATE`) → ticket `active` and not revoked (`TICKET_ALREADY_USED` / `TICKET_EXPIRED` / `TICKET_NOT_ACTIVE`) → `showtimeStart ≤ now ≤ showtimeEnd` (`CHECKIN_NOT_OPEN` before, `TICKET_EXPIRED` after) → conditional write `updateMany({ id, status: 'active', revokedAt: null })`. A `count === 0` means another scanner or the expiry sweep won the race; the service re-reads and reports the real status.

Status lifecycle:

| Transition          | Trigger                                                                                                                                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `active → used`     | this endpoint, only inside the showtime window                                                                                                                                                                                                            |
| `active → expired`  | `TicketsService.expireOverdueTickets` (`@Cron(EVERY_MINUTE)`) once `showtimeEnd` passed; every transfer still open on the ticket is closed (`pending → expired`) in the same transaction, so a ticket is never `expired` while a transfer still claims it |
| `active → refunded` | `POST /tickets/:id/cancel`                                                                                                                                                                                                                                |

`expired` is persisted, not derived: clients read `ticketStatus` directly. The `cancelled` enum member exists but nothing writes it (refunds use `refunded`).

Transfer lifecycle (`ticket_transfer.status`) is separate: `pending → awaiting_payment` is the recipient accepting, `awaiting_payment → accepted` is their money landing, `declined` / `cancelled` are human decisions, and `expired` is the system closing a deal nobody finished. The accept window is the **same two-hour-before-start cutoff** as modify/cancel (`requireModificationWindow`, `MUTATION_WINDOW_SECONDS`), so a `pending` offer past it can never be accepted; the payment window is `TRANSFER_PAYMENT_WINDOW_SECONDS` (900 s) from the accept. `TicketTransferService.expireLapsedTransfers` (`@Cron(EVERY_MINUTE)`) closes both (`→ expired`), re-arms the sender's QR (`revoked_at = NULL`) and notifies both parties. The list/detail payloads only ever expose the two **open** states, so the FE never sees `expired`.

### 7.2 `PATCH /api/v1/tickets/:id/modify`

A modification is **free by construction**: the server accepts only changes that keep the amount paid identical, so there is no payment or refund step. Send at least one field — an absent key means "unchanged", and an empty body is a `400`:

```json
{ "newShowtimeId": "…uuid…", "newSeatIds": ["…uuid…", "…uuid…"] }
```

Checks, in this order (all server-side):

| Check                                                               | Failure                            |
| ------------------------------------------------------------------- | ---------------------------------- |
| ticket exists and is mine                                           | `404`                              |
| the ticket has no open transfer                                     | `TICKET_TRANSFER_PENDING`          |
| ticket `active`, QR not revoked                                     | `TICKET_NOT_ACTIVE`                |
| current showtime is ≥ 2 h out                                       | `MODIFICATION_NOT_ALLOWED`         |
| no `ticket_modification` row yet (one change per ticket, DB-unique) | `MODIFICATION_LIMIT_REACHED`       |
| target showtime exists, same movie, same cinema, itself ≥ 2 h out   | `404` / `MODIFICATION_NOT_ALLOWED` |
| the target is the current showtime **and** the same seat set        | `400 VALIDATION_ERROR`             |
| a room change carries `newSeatIds`                                  | `400 VALIDATION_ERROR`             |
| seat count equals the ticket's                                      | `MODIFICATION_SEAT_COUNT_MISMATCH` |
| new seats are the **same multiset of seat types**                   | `MODIFICATION_REQUIRES_PAYMENT`    |
| SweetBox pair rule                                                  | `400 VALIDATION_ERROR`             |
| seats still free in the target showtime                             | `SEAT_TAKEN`                       |

The no-op rule is not cosmetic: the seat map paints the ticket's own seats as occupied, so only a direct API call can send them back — accepting it would spend the one allowed change and rotate the QR without moving anything. The same seats on a **different** showtime stay legal (that is a real move).

The multiset rule (never a price total) is deliberate: `SeatType.basePrice` is global and admin-editable, so the paid `BookingSeat.price` snapshot is the only honest comparison. A same-type swap reuses those prices verbatim and `Booking.totalPrice` is never rewritten — a showtime move does not reprice anything either.

Response (`data`): `{ ticketId, showtimeId, seatIds, oldTotal, newTotal, delta }` with `oldTotal === newTotal` and `delta === 0`; the zero is the invariant, not a computed fee.

One transaction: the `ticket_modification` audit row is inserted **first** — its unique `ticket_id` index is the concurrency arbiter, so a second change rolls back and answers `409` — then the reservations move to the target showtime, `BookingSeat` rows are rewritten only when the room changed, `Booking.showtimeId` is updated when the showtime moved, and `qrToken` is rotated so a screenshot of the old QR stops working. No `Payment` or `Refund` row is ever written.

`GET /tickets/:id/modify/eligible-showtimes` lists the same-movie, same-cinema candidates with `requiresSeatSelection` (`true` when the row's room differs from the ticket's, i.e. the current seat ids do not exist on that map). Cross-cinema moves are a new order, not a modification.

### 7.3 `POST /api/v1/tickets/:id/cancel`

The policy is **time-gated, not fee-gated**: outside the two-hour cutoff the cancel is refused (`409 MODIFICATION_NOT_ALLOWED`, `requireModificationWindow`) and inside it the refund is **100 % of what the booking paid** — seats and snacks alike. There is no cancellation fee constant; a partial amount only ever comes from a cancelled subset of seats or a provider-side partial.

One transaction: the ticket becomes `refunded` with `revokedAt = now` (the QR dies even though the status would already block a scan), the booking becomes `cancelled`, the `SeatReservation` rows are deleted so the seats are sellable again, and a `Refund { amount = Booking.totalPrice, status: processing, reason: user_cancelled }` is attached to the booking's **latest** `Payment` — the refund never invents its own charge, so `REFUND_NOT_ALLOWED` answers when no payment exists. Provider money movement is a separate worker (outbox): the endpoint only records the obligation, hence `refundStatus: "processing"` (or `"none"` when the amount is 0). The booking status is left alone by a **transfer** cancel — the reservation cleanup is shared, the order itself is not.

### 7.4 Paid transfer: offer → accept → pay

A transfer trades the **whole ticket**, never a seat subset: there is no seat picker and no snack toggle. The price is the booking's total (seats + snacks) frozen into `ticket_transfer.amount` when the offer is created, and the money invariant is **recipient pays exactly `amount`, sender is refunded exactly the same** (`R = S = P`). Ownership only moves on capture — an accepted-but-unpaid deal leaves the ticket with the sender.

```json
{ "recipientEmail": "friend@example.com" }
```

Lifecycle (`ticket_transfer.status`):

| From                           | To                 | Trigger                                                                                                                 |
| ------------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `pending`                      | `awaiting_payment` | `POST /tickets/transfers/:transferId/accept` (recipient, inside the 2 h window) — sets `paymentExpiresAt = now + 900 s` |
| `awaiting_payment`             | `accepted`         | the recipient's charge captures (settle branch below)                                                                   |
| `pending` / `awaiting_payment` | `declined`         | recipient declines (a live attempt is expired first)                                                                    |
| `pending` / `awaiting_payment` | `cancelled`        | sender withdraws — `409 TRANSFER_PAYMENT_IN_PROGRESS` while the recipient's checkout is live                            |
| `pending` / `awaiting_payment` | `expired`          | accept window or payment deadline lapsed (cron, or a later attempt finding the deal closed)                             |

Accept is a pure DB transition: it creates **no** charge, so a recipient who closes the tab after accepting returns to `awaiting_payment` with nothing owed yet. The checkout is `POST /payments/transfers/:transferId/create` (get-or-create; the recipient must own the deal and it must still be `awaiting_payment` inside its window). The attempt is `payment.kind = 'transfer'` with `transferId` set and its `expiresAt` **pinned to `transfer.paymentExpiresAt`** — a retry after the code lapses never buys more time. A partial unique index keeps one live transfer attempt per deal, so a replay returns the winner instead of minting a second charge. `GET …/intent` answers `404` until an attempt exists, which is where the FE starts its method picker; `simulate` / `sync` mirror the booking routes (demo-only and provider reconcile respectively) and both answer `{ settlement, paymentId, refundId, ticketId, transferId, bookingStatus, intent }`.

Capture runs inside the same IPN transaction as an order (`PaymentIpnService.captureCharge` branches on `payment.kind`):

| Situation                                                        | Result                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| deal still `awaiting_payment` and the ticket still changes hands | `settlement: "transfer_settled"` — `Ticket.ownerId` moves to the recipient, the deal is `accepted`, `qrToken` is rotated **once**, the sender's original booking payment gets `Refund { reason: transfer_settlement }`, both parties get `transfer_accepted` |
| deal already `accepted` (a second capture)                       | `settlement: "duplicate_charge"` — captured amount refunded to the recipient (`reason: duplicate_payment`), nothing moves                                                                                                                                    |
| deal expired / declined / cancelled                              | `settlement: "transfer_expired"` — captured amount refunded to the recipient (`reason: payment_after_expiry`), nothing moves                                                                                                                                 |

Late money is **always refunded, never settled** — the payment stays `success` and the refund row is the proof. Like every refund in this codebase the row is recorded (`status: pending`) and the provider move is the separate outbox worker, so the endpoints never call a gateway.

QR rules follow ownership: opening a transfer revokes the sender's QR (`revoked_at = now`), cancel/decline/expiry re-arm it for the sender, and settlement rotates the token before the recipient ever sees it — so a screenshot from either side is dead.

Because a captured charge cannot say whether the deal settled or was refunded, the recipient's checkout confirms with `GET /tickets/:id` (Bearer): `viewerRole === "owner"` means the ticket moved; anything else means the money is on its way back.

---

## 8. Error code catalog

Error envelope: `{"error":{"code":"…","message":"…"}}`. Codes are defined in `src/common/constants/error-codes.ts`.

| Code                                    | HTTP    | Thrown when                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`                      | 400     | DTO validation failure (global filter) or domain pre-check in `POST /bookings`                                                                                                                                                                                                                                                     |
| `UNAUTHORIZED`                          | 401     | missing/invalid/expired JWT; bad refresh token; wrong email/password on login (Nest `UnauthorizedException` → mapped)                                                                                                                                                                                                              |
| `FORBIDDEN`                             | 403     | reviewing someone else's review (`ForbiddenException` → mapped)                                                                                                                                                                                                                                                                    |
| `NOT_FOUND`                             | 404     | unknown resource (`NotFoundException` → mapped) or Prisma `P2025` (via `PrismaExceptionFilter`); foreign booking on `GET /bookings/:id`                                                                                                                                                                                            |
| `CONFLICT`                              | 409     | generic 409 without a domain code (status → code map)                                                                                                                                                                                                                                                                              |
| `EMAIL_EXISTS`                          | 409     | `POST /auth/register` duplicate email                                                                                                                                                                                                                                                                                              |
| `EMAIL_NOT_VERIFIED`                    | 403     | `POST /auth/login` with correct credentials on an account whose `email_verified_at` is NULL                                                                                                                                                                                                                                        |
| `EMAIL_TOKEN_INVALID`                   | 400     | `POST /auth/verify-email` / `POST /auth/reset-password`: unknown, wrong-purpose, used or expired `email_token` — one code for all of them                                                                                                                                                                                          |
| `ALREADY_REVIEWED`                      | 409     | second review for the same movie                                                                                                                                                                                                                                                                                                   |
| `ALREADY_WISHLISTED`                    | 409     | second wishlist entry for the same movie (§5)                                                                                                                                                                                                                                                                                      |
| `SEAT_TAKEN`                            | 409     | seat-hold conflict or booking-create seat conflict (§6)                                                                                                                                                                                                                                                                            |
| `BOOKING_EXPIRED`                       | 409     | pay attempt after the 10-minute payment window (decided in SQL, not by the app clock)                                                                                                                                                                                                                                              |
| `INVALID_STATE`                         | 409     | paying a non-`pending` booking, paying once the showtime has started, or another payment attempt in flight (§6)                                                                                                                                                                                                                    |
| `INTERNAL_SERVER_ERROR`                 | 500     | unexpected errors (status → code map)                                                                                                                                                                                                                                                                                              |
| `RATE_LIMITED`                          | 429     | throttler rejection (global 100 req/60 s/IP; stricter on `login`/`register`/`refresh`)                                                                                                                                                                                                                                             |
| `TICKET_NOT_ACTIVE`                     | 409     | transfer/cancel on a non-`active` or QR-revoked ticket; modify on any state other than an open transfer (§7)                                                                                                                                                                                                                       |
| `TICKET_TRANSFER_PENDING`               | 409     | modify/eligible-showtimes while the ticket has an open transfer — cancel the offer first (opening it revoked the QR)                                                                                                                                                                                                               |
| `TRANSFER_NOT_PENDING`                  | 409/404 | no open transfer (cancel/accept/decline on settled, expired or missing transfer; also a transfer checkout whose window closed)                                                                                                                                                                                                     |
| `TRANSFER_PAYMENT_IN_PROGRESS`          | 409     | the sender tried to withdraw while the recipient's checkout is live — wait for the attempt to finish or expire (§7.4)                                                                                                                                                                                                              |
| `NOT_TRANSFER_RECIPIENT`                | 403     | accept/decline by anyone but the recipient; sender-only cancel by others (`FORBIDDEN` family)                                                                                                                                                                                                                                      |
| `MODIFICATION_NOT_ALLOWED`              | 409     | transfer/modify/cancel inside 2 h of showtime; modify to another movie or another cinema                                                                                                                                                                                                                                           |
| `MODIFICATION_REQUIRES_PAYMENT`         | 409     | modify to seats of a different type mix — the amount paid would change; cancel + rebook instead (§7.2)                                                                                                                                                                                                                             |
| `MODIFICATION_LIMIT_REACHED`            | 409     | second modify of the same ticket (DB-unique `ticket_modification.ticket_id`)                                                                                                                                                                                                                                                       |
| `MODIFICATION_SEAT_COUNT_MISMATCH`      | 409     | modify to a different number of seats than the ticket covers (§7.2)                                                                                                                                                                                                                                                                |
| `RECIPIENT_NOT_FOUND`                   | 422     | transfer to a nonexistent user (ticket exists, recipient does not)                                                                                                                                                                                                                                                                 |
| `REFUND_NOT_ALLOWED`                    | 409     | cancel with no original booking payment to refund against                                                                                                                                                                                                                                                                          |
| `IDEMPOTENCY_IN_PROGRESS`               | 409     | `Idempotency-Key` still held by an in-flight twin of the same request (§0)                                                                                                                                                                                                                                                         |
| `IDEMPOTENCY_KEY_REUSED`                | 422     | the same `Idempotency-Key` sent with a different body/params (§0)                                                                                                                                                                                                                                                                  |
| `INVALID_SIGNATURE`                     | 400     | `POST /payments/ipn/:provider`: the payload signature does not verify — nothing is read or written (§4.16)                                                                                                                                                                                                                         |
| `PAYMENT_AMOUNT_MISMATCH`               | 400     | a signed webhook (or provider status poll) reports an amount that is not the attempt's amount — never settled (§4.16)                                                                                                                                                                                                              |
| `TICKET_NOT_ISSUED`                     | —       | defined in constants but **not currently thrown** (issuance shares the pay transaction, so the state cannot occur)                                                                                                                                                                                                                 |
| `INVALID_QR`                            | 400     | `POST /admin/tickets/check-in`: payload fails signature verification or the embedded token does not match the stored `qrToken`                                                                                                                                                                                                           |
| `TICKET_ALREADY_USED`                   | 409     | `POST /admin/tickets/check-in` on a ticket already scanned (message carries `usedAt`); also the loser of a concurrent scan race                                                                                                                                                                                                          |
| `TICKET_EXPIRED`                        | 409     | `POST /admin/tickets/check-in` after `showtimeEnd` (even inside the ≤1 min sweep lag) or on an `expired` ticket                                                                                                                                                                                                                          |
| `CHECKIN_NOT_OPEN`                      | 409     | `POST /admin/tickets/check-in` before `showtimeStart`                                                                                                                                                                                                                                                                                    |
| `SERVICE_UNAVAILABLE`                   | 503     | Redis unreachable — every `/seat-holds*` endpoint fails fast with no DB fallback (`RedisService.run`); also `GET /health` when a probe fails (§9); also `POST /payments/:bookingId/create` when the chosen method has no adapter in the running mode (§4.12 — the provider call itself failing answers **502** with the same code) |
| `UNKNOWN_ERROR`                         | other   | any status not in the map                                                                                                                                                                                                                                                                                                          |
| `INVALID_CREDENTIALS`, `USER_NOT_FOUND` | —       | defined in constants but **not currently thrown** (login/users use `UNAUTHORIZED`/`NOT_FOUND` instead)                                                                                                                                                                                                                             |

---

## 9. Operations

### `GET /api/v1/health/live`

Public liveness probe. No dependency is touched: it answers **200** `{ status: "ok" }` as long as the process can serve HTTP, so a PostgreSQL/Redis outage never restarts the container.

### `GET /api/v1/health/ready`

Public readiness probe (Terminus). `@Public()` by design so a load balancer can reach it without a token.

| Check      | Probe                                          |
| ---------- | ---------------------------------------------- |
| `database` | `PrismaHealthIndicator.pingCheck` (`SELECT 1`) |
| `redis`    | `RedisService.ping()` (`PING`, 3 s timeout)    |

The two dependencies are reported separately on purpose: the API stays up when Redis is down — only `/seat-holds*` and the response cache stop working — so a consumer that depends on those routes can watch `redis` on its own.

- **200** — every check passing. Body is the Terminus report (`{ status, info, error }`) inside the usual `{ data }` envelope.
- **503** `SERVICE_UNAVAILABLE` — one or more checks failing. Terminus throws `ServiceUnavailableException`, so the body is the normal error envelope; the failing indicator's details are logged server-side (`Health Check has failed!`) rather than returned.

### `GET /api/v1/health`

Backwards-compatible alias of `/health/ready` (same checks, same 200/503): the probes and uptime checks written before the split keep working.

Downstream semantics of `redis: down`: [`booking-api-contract.md`](booking-api-contract.md) §5.3 — seat holds fail fast with 503, the response cache degrades to a plain PostgreSQL query.

---

## 10. Notifications (3 endpoints)

Per-user inbox. All routes are `@Public() + ReadAuthGuard` (Bearer JWT **or** refresh cookie) and always scoped to the current user; the id route is owner-or-404 (no 403 path). Notification content is generated **server-side from real activity** (payment / transfer / cancel / expiry / modify / moderation / reminder). Each row stores a stable `code` plus its display `params` (ids + canonical names — titles and user names are the same in both languages), and the wire text is rendered from them **at read time**, so `?lang=vn` reads the same inbox in Vietnamese without any row being rewritten. `title`/`message`/`href`/`actionLabel` keep the canonical English render as the fallback for rows written before the codes existed.

### Notice codes

`code` is internal (never rendered); `type` is the only field the client switches on.

| `code`                      | `type`  | Recipient     | Emitted when                                                                     | CTA             |
| --------------------------- | ------- | ------------- | -------------------------------------------------------------------------------- | --------------- |
| `payment_success`           | success | payer         | a charge settles and the ticket is minted                                        | `/tickets/:id`  |
| `payment_failed`            | error   | payer¹        | every declined capture: provider IPN, `/simulate`, legacy `/pay`                 | —               |
| `transfer_received`         | info    | recipient     | a sender offers the ticket                                                       | `/tickets/:id`  |
| `transfer_awaiting_payment` | info    | sender        | the recipient accepted and is paying                                             | `/tickets/:id`  |
| `transfer_accepted`         | success | sender        | the deal settled — the money arrives, the ticket left                            | `/tickets/:id`  |
| `transfer_payment_success`  | success | recipient     | the same settlement, from the payer's side                                       | `/tickets/:id`  |
| `transfer_declined`         | warning | sender        | the recipient declined                                                           | `/tickets/:id`  |
| `transfer_cancelled`        | warning | recipient     | the sender withdrew the offer                                                    | `/tickets/:id`  |
| `transfer_expired`          | warning | sender        | the accepted deal was not paid inside its window                                 | `/tickets/:id`  |
| `transfer_offer_expired`    | warning | sender        | the recipient never answered                                                     | `/tickets/:id`  |
| `ticket_cancelled`          | warning | owner         | the owner cancelled and a refund was queued                                      | `/tickets/:id`  |
| `booking_expired`           | warning | booking owner | the expiry sweep flipped a pending order (`pending → expired`)                   | `/movies/:slug` |
| `ticket_modified`           | info    | owner         | a modification committed; the time is stated only when the showtime moved        | `/tickets/:id`  |
| `showtime_reminder`         | info    | ticket owner  | cron, once per ticket, 12 h before its showtime (`SHOWTIME_REMINDER_LEAD_HOURS`) | `/tickets/:id`  |
| `review_removed`            | warning | review author | an admin soft-deleted someone else's review                                      | `/movies/:slug` |
| `review_restored`           | success | review author | the moderated review was restored                                                | `/movies/:slug` |

¹ On a `kind = 'transfer'` charge, `payment.booking.userId` is the **sender** of the original order — the notice goes to `payment.transfer.recipientId` instead.

Rules that hold for every code:

- **After commit, fire-and-forget.** A producer is called with `void` once its transaction has committed; delivery failure is logged and never fails the request (money has already moved).
- **Idempotent by the same conditional write that decided the state.** A replayed IPN (`captured.count === 0`), a duplicate decline (`claimPendingPayment.count === 0`) or a booking that lost the expiry race emits nothing.
- `showtime_reminder` is **at-most-once**: `ticket.reminder_sent_at` is stamped by a conditional `updateMany` _before_ publishing, so concurrent instances cannot send twice, and a lost delivery is not retried (a duplicate nags; a miss leaves the ticket in the inbox). Tickets bought inside the window (`issued_at > start − 12 h`), started showtimes, non-`active` tickets and tickets with an open transfer (`revokedAt != null`) are skipped.

### `GET /api/v1/notifications`

|       |                                                                                         |
| ----- | --------------------------------------------------------------------------------------- |
| Auth  | Bearer/cookie                                                                           |
| Query | `lang` (`en`\|`vn`, default `en`) · `page` (≥1, default 1) · `limit` (1–50, default 20) |

- `200` → `{"data":[<notification>],"meta":{"unreadCount":2,"total":7,"page":1,"limit":20,"hasNextPage":false}}` (newest first)
- `<notification>` = `{"id":"uuid","type":"success"|"error"|"warning"|"info","title":"…","message":"…"|null,"href":"/tickets/:id"|null,"actionLabel":"…"|null,"isRead":false,"meta":<object>|null,"createdAt":"2026-10-17T10:00:00.000Z"}`
- `401` → `UNAUTHORIZED`

### `PATCH /api/v1/notifications/read-all`

|      |               |
| ---- | ------------- |
| Auth | Bearer/cookie |

- `200` → `{"data":{"updated":5}}` (idempotent; `updated` may be `0`)

### `PATCH /api/v1/notifications/:id/read`

|      |               |
| ---- | ------------- |
| Auth | Bearer/cookie |
| Path | `id` (UUID)   |

- `200` → `{"data":{"id":"uuid","isRead":true}}`
- `404` → `NOT_FOUND` (missing **or** foreign) · `401` → `UNAUTHORIZED` · `400` → `VALIDATION_ERROR` (non-UUID)

---

## 11. Realtime (Socket.IO)

A push layer sits **on top of** the REST inbox (§10). REST stays the source of truth (initial load + every reconnect resync); the socket only fan-outs _new_ notifications.

|           |                                                                                                                                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transport | Socket.IO on the same API origin, default path `/socket.io` (CORS allowlisted to `CORS_ORIGINS`, credentials on)                                                                                                                                                                                |
| Auth      | Access token in the handshake: `io(BACKEND_URL, { auth: { token } })`. A missing/invalid token is disconnected immediately; a valid socket joins room `user:<id>`                                                                                                                               |
| Event     | `notification:new` → one `<notification>` (same shape as §10), delivered only to the owner's room. The payload is rendered in the **canonical locale (English)**: a socket has no `?lang=`. Clients re-read the inbox (§10) after a push, which is where the row lands in the reader's language |
| Fan-out   | Redis pub/sub adapter (`@socket.io/redis-adapter`) lets every API instance reach any instance's sockets — **no sticky sessions** required                                                                                                                                                       |
| Reconnect | On (re)connect the client re-fetches `GET /notifications` (§10) to resync anything missed while offline                                                                                                                                                                                         |

Producers emit after their DB transaction commits, fire-and-forget (delivery failure never fails the request): payment success, **payment failed (every declined capture)**, transfer received, transfer awaiting payment (the recipient accepted), transfer accepted (settled — both parties, plus `transfer_payment_success` to the payer), transfer declined, transfer cancelled, transfer expired (both parties — see §7.4), ticket cancelled + refund, **booking expired (expiry sweep)**, **ticket modified (reschedule/seat swap)**, **showtime reminder (cron, 12 h ahead)**, **review removed / review restored (admin moderation)**.

---

## 12. Admin management (CRUD surface)

Admin surface lives under `/api/v1/admin/*`: every admin verb is `@Roles('ADMIN')` (HTTP `403 FORBIDDEN` for other roles), and **every admin write invalidates the response-cache namespaces it can denormalize** (§0/response cache), so stale public reads never outlive more than one invalidation round-trip.

Common error semantics across this section:

- `401 UNAUTHORIZED` / `403 FORBIDDEN` — missing/expired token, or role ≠ `ADMIN`
- `400 VALIDATION_ERROR` — class-validator DTO (unknown fields are dropped for PATCH-friendly partial updates, absent non-whitelisted ones rejected)
- `404 NOT_FOUND` — unknown id/slug
- `409 IN_USE` (`MOVIE_IN_USE`, `SHOWTIME_IN_USE`, `ROOM_IN_USE`, or shared `IN_USE`) — **referenced rows are deactivated, never deleted** (`requireNotInUse` in `food/utils/snack-in-use.util.ts` is reused by food, combos, genres, formats and age-ratings)

| Domain                         | Verbs                 | Paths                                                            | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | --------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Movies                         | GET·POST·PATCH·DELETE | `/admin/movies`, `/admin/movies/:slug`                       | Keyed on `:slug`. `rating` is read-only everywhere: it is the review average and starts as `null`, so no create/update payload accepts a score (sending `editorialRating` is a 400). DELETE → 409 `MOVIE_IN_USE`                                                                                                                                                                                                                                                |
| Movie cast                     | GET·POST·PATCH·DELETE | `/admin/movies/:slug/cast`, `/admin/movies/:slug/cast/:castId`               | `sort_order` per movie (billing order). `CastMember` is a shared entity — member writes propagate to every linked movie                                                                                                                                                                                                                                                                                              |
| Cast members                   | GET·POST·PATCH·DELETE | `/admin/cast`, `/admin/cast/:id`                               | Shared actor catalog: `GET /admin/cast` paginates + `search` + `movieCount`; POST/PATCH reject a duplicate `name` (409); DELETE → 409 `IN_USE` while linked (unlink from movies first)                                                                                                                                                                                                                                                                                            |
| Genres / Formats / Age ratings | GET·POST·PATCH·DELETE | `/admin/{genres,formats,age-ratings}`, `/admin/:kind/:id`                    | `isActive` filter toggle + `sortOrder`; delete referenced by movies/showtimes → 409 `IN_USE`; writes invalidate `movies` (and `showtimes` for formats)                                                                                                                                                                                                                                                                                                                                                   |
| Cinemas                        | GET·POST·PATCH·DELETE | `/admin/cinemas`, `/admin/cinemas/:id`                     | Admin rows embed per-room showtime/seat counts; cinema delete only when room-free (409 `IN_USE`); writes invalidate `cinemas`+`showtimes`+`movies`                                                                                                                                                                                                                                                                                                                                                       |
| Rooms                          | GET·POST·PATCH·DELETE | `/admin/rooms`, `/admin/rooms/:id`, `/admin/rooms/:id/seat-layout`                 | Admin-only controller. **Seat layout is the ONLY seat write path**: one transaction swaps `RoomSeatConfig` segments and re-derives `Seat` rows (seat ids rotate → refused for scheduled rooms, 409 `ROOM_IN_USE`). `GET /admin/rooms/:id/seat-layout` returns the stored layout in the exact write-payload shape (`rows: []` before the first write), and `POST` now answers the same shape so the editor re-seeds from the write result. Rename/move (`PATCH`) always allowed — history travels with the room |
| Seat types                     | GET                   | `/admin/seat-types`                                                    | Admin-only catalog behind the room layout editor: `id`/`name`/`basePrice`. No public read — only admins assign types to segments; the editor picks a type per segment from this list                                                                                                                                                                                                                                                                                                                     |
| Showtimes                      | POST·PATCH·DELETE     | `/admin/showtimes`, `/admin/showtimes/:id`                                   | POST rejects room overlap → 409 `SHOWTIME_CONFLICT` (same `btree_gist` window as booking conflicts); `end_time = start + duration + 15 min` (`SHOWTIME_CLEANING_BUFFER_MINUTES`); DELETE with booked seats → 409 `SHOWTIME_IN_USE`                                                                                                                                                                                                                                                                       |
| Food items                     | GET·POST·PATCH·DELETE | `/admin/food-items`, `/admin/food-items/:id`            | Public snack step reads `isActive: true` only; admin rows carry `bookingCount`; delete with history → 409 `IN_USE` (deactivate instead)                                                                                                                                                                                                                                                                                                                                                                  |
| Combos                         | GET·POST·PATCH·DELETE | `/admin/combos`, `/admin/combos/:id`                        | Same semantics as food                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Users                          | GET·PATCH             | `/admin/users`, `/admin/users/:id`, `/admin/users/:id/role`, `/admin/users/:id/status` | `/user/search` is public and declared before. Role change: `403 SELF_ROLE_CHANGE` on self, `409` when demoting the last active admin (checked inside one tx). Status ban/unban: ban revokes every live refresh token and login/refresh refuse `403 ACCOUNT_BANNED`; self-ban refused                                                                                                                                                                                                                     |
| Payment methods                | GET·PATCH             | `/admin/payment-methods`, `/admin/payment-methods/:id`                   | `:id` **is** the `PaymentMethod` enum (unknown → clean 404). PATCH edits localized labels/name/sortOrder/`isActive`; sellability stays `isActive && registry.isEnabled(id)` — never a stored state. Cache: `payment-methods`                                                                                                                                                                                                                                                                             |
| Transactions                    | GET·POST              | `/admin/transactions`, `/admin/transactions/export`, `/admin/transactions/:id`, `/admin/transactions/:id/cancel` | A booking IS the order record: list filters on booking status + latest `kind=booking` payment (status/method) + showtime date + free-text search (customer/contact/movie), DB-paginated; `export` streams CSV (≤5000 rows, same filters). Detail carries every payment kind + refunds + ticket. Cancel: `pending` closes unpaid (conditional flip — a payment landing mid-cancel wins and re-reads into the paid path); `paid` delegates to the ticket refund flow, which routes the money (original order vs settled transfer) |
| Tickets (admin)                 | GET·POST              | `/admin/tickets`, `/admin/tickets/:id`, `/admin/tickets/:id/check-in`, `/admin/tickets/:id/cancel` | Entitlement surface beside the QR gate scan (§7.1): DB-paginated list (`status`/showtime date/`ownerSearch` on owner or buyer), detail without the QR credential, manual check-in by id, staff cancel (`admin_cancelled`) — same paid-transfer money routing as the customer cancel minus owner/window checks |
| Reviews moderation             | GET·PATCH             | `/admin/reviews`, `/admin/reviews/deleted`, `/admin/reviews/:reviewId/restore` | See §4: ADMIN soft-deletes others' reviews; `/admin/reviews` is the full review table (author/movie/rating/status filters), `/admin/reviews/deleted` the restore queue                                                                                                                                                                                                                                                                                                                                          |
| Contact messages               | GET·PATCH             | `/admin/contact-messages`, `/admin/contact-messages/:id/status` | One-way support inbox (§13): `GET` lists newest-first with optional `?status=` + pagination (admin read = Bearer **or** refresh cookie); `PATCH /:id/status` sets `NEW`/`READ`/`REPLIED`/`CLOSED` (Bearer-only write). No reply thread — the admin answers from their own mailbox                                                                                                                                                              |
| Refunds (admin)                | GET·POST              | `/admin/refunds`, `/admin/refunds/:id`, `/admin/refunds/:id/retry` | The refund outbox as a table: `GET` paginates newest-first with optional `?status=` (`pending`/`processing`/`succeeded`/`failed`), each row joining the charge (`payment.method`/`amount`/`transactionRef`), its booking and the booking's owner (`user.id`/`name`/`email`). `GET /:id` is the same shape for one row. `POST /:id/retry` requeues a **`failed`** refund for the dispatch worker — conditional flip (`status='failed'` inside the WHERE, `attempts`/`claimToken`/`failureReason`/`completedAt` reset), so a non-failed or already-retried row answers `409 CONFLICT`; unknown id → `404`. Bearer-only write                                                                                                                                                              |
| Reconciliations (admin)        | GET·POST              | `/admin/reconciliations`, `/admin/reconciliations/:id`, `/admin/reconciliations/:id/resolve` | The settlement-obligation queue: rows written when a deal settled but the payment to refund could not be proven. `GET` paginates **oldest-first** with optional `?status=` (`pending`/`resolved`); each row joins the `transfer` (status/ticketId/amount/recipient), its `booking` (+ owner) and the triggering `payment` (`method`/`amount`/`transactionRef`). `POST /:id/resolve` takes `{note?}` and flips `pending → resolved` conditionally (`status='pending'` inside the WHERE, `resolutionNote`/`resolvedAt` stamped) — double-submit → `409 CONFLICT`, unknown id → `404`. The operator settles the money by hand; the row is audit, not a money path. Bearer-only write |

---

## 13. Contact

One-way support: a visitor submits a message, it is stored in `contact_message` (`status = NEW`) and — when `ADMIN_NOTIFY_EMAIL` is configured — a notification mail goes to that mailbox. There is no reply thread; the admin answers from their own email client. Always succeeds once the row saves (mail is best-effort).

### `POST /api/v1/contact`

|      |            |
| ---- | ---------- |
| Auth | public, throttled 5/min |
| Body | `email` (valid email, required) · `subject` (required, ≤200) · `message` (required, ≤5000) · `name` (optional, ≤120) |

- `201` → `{"data":{"message":"..."}}`
- `400` → `VALIDATION_ERROR` · `429` → `RATE_LIMITED`

Admin reads/writes: see §12 (`/admin/contact-messages`).

---

## Maintenance

> **Rule**: adding or changing an endpoint (route, DTO, response shape, error code) requires updating this file in the same change — Swagger only reflects request DTOs, not response shapes.
