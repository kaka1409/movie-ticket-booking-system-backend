# Backend environment variables

## Environment Variables (.env.local)

```
PORT=8080
DATABASE_URL="YOUR-DATABASE-URL"
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="1h"
REFRESH_TOKEN_SECRET="your-refresh-token-secret"
REFRESH_TOKEN_EXPIRES_IN="30d"
TICKET_QR_SECRET="your-32-plus-char-random-secret-here"   # required — signs the check-in QR payload
CORS_ORIGINS="http://localhost:3000"
TRUST_PROXY="false"
COOKIE_SECURE="true"
ENABLE_SWAGGER="true"
DB_POOL_MAX=10
REDIS_HOST=localhost
REDIS_PORT=9001
REDIS_PASSWORD=
REDIS_DB=0

# Payments (validated by env.validation.ts; `simulated` needs none of the MoMo vars)
PAYMENT_GATEWAY_MODE="simulated"      # simulated | sandbox | live
PUBLIC_API_BASE_URL="https://your-public-api-host"   # base for the provider's IPN callback
FE_BASE_URL="http://localhost:3000"
SIMULATED_GATEWAY_SECRET="not-a-real-key-only-signs-demo-payloads"
MOMO_API_BASE_URL="https://test-payment.momo.vn"     # live: https://payment.momo.vn (boot guard)
MOMO_PARTNER_CODE=""
MOMO_ACCESS_KEY=""
MOMO_SECRET_KEY=""
MOMO_ENABLED="false"                  # sales switch only — webhooks/sync still resolve the adapter
MOMO_PARTNER_NAME="PrimeSeat"
MOMO_STORE_ID="PrimeSeatStore"
MOMO_REQUEST_TYPE="captureWallet"
MOMO_HTTP_TIMEOUT_MS=10000
# VNPay — redirect-based; base URL is the hosted pay page (vpcpay.html)
VNPAY_API_BASE_URL="https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"  # live: production pay host (boot guard)
VNPAY_TMN_CODE=""
VNPAY_HASH_SECRET=""
VNPAY_ENABLED="false"                  # sales switch only — webhooks/sync still resolve the adapter
VNPAY_HTTP_TIMEOUT_MS=10000

# Transactional email (verified/reset links, booking e-tickets).
# `disabled` logs the rendered mail and still reports success — dev flows work
# with no provider. `resend` fails fast at boot without RESEND_API_KEY.
EMAIL_PROVIDER="disabled"                 # disabled | resend
EMAIL_FROM="PrimeSeat <no-reply@primeseat.local>"
RESEND_API_KEY=""                         # required when EMAIL_PROVIDER=resend
RESEND_TIMEOUT_MS=10000

# Support inbox: POST /contact stores the row always; when set, a
# notification mail goes to this mailbox (unset/empty = store-only).
ADMIN_NOTIFY_EMAIL=""

# Optional admin bootstrap — all-or-nothing (env validation fails boot on a
# partial group). When all three are set, the account is created — or an
# existing one promoted — as role=ADMIN with emailVerifiedAt=now() on every
# boot; the env password is re-applied each time (bcrypt, never logged).
# ADMIN_PASSWORD must satisfy the register rules (8+, upper, digit, special).
ADMIN_EMAIL=""
ADMIN_PASSWORD=""
ADMIN_FULLNAME=""

# Google Sign-In (GIS button → POST /auth/google). GOOGLE_CLIENT_ID is the
# OAuth client id the ID token's `aud` must match; GOOGLE_CLIENT_IDS is an
# optional comma-separated list of extra accepted audiences (staging/prod).
# Both unset → /auth/google rejects every credential with 401.
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_IDS=""

# AI assisted movie discovery (optional until configured)
TMDB_API_KEY="your-tmdb-api-key"
OPENROUTER_API_KEY="your-openrouter-api-key"
OPENROUTER_MODEL="openai/gpt-4o-mini"
MOVIE_RESEARCH_ENABLED="true"

# Demo only: "true" skips the showtime start/end window at the check-in gate
# (staff QR rehearsal outside showtime hours). Default "false" — never enable
# on a live deployment.
CHECKIN_WINDOW_BYPASS="false"
```

Convention: `.env.example` (committed, template) and `.env.local` (gitignored, actual values). Postgres container credentials live in `.env.local` (gitignored, filled in by hand — placeholders only in `.env.example`) and must match the user/database in `DATABASE_URL`; compose fails fast when they are missing. Never commit real secrets. Every variable is validated at boot by `env.validation.ts` — a missing/invalid one fails startup instead of surfacing later.
