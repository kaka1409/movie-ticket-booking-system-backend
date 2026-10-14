# Production image for the PrimeSeat NestJS API (VPS single-host deploy).
# Built by docker-compose.prod.yml (`api` service). Local dev does NOT use
# this file — dev runs `pnpm start:dev` on the host + docker-compose.dev.yml.
#
# Layout assumptions (verfied against this repo):
# - `pnpm build` (nest) emits dist/ with generated Prisma client compiled in
#   (src/generated/prisma/*.ts → dist/generated/…); no extra copy needed.
# - `start:prod` = `node dist/main`; app.listen(port) binds 0.0.0.0 by default.

FROM node:24-alpine AS deps
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@12 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:24-alpine AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@12 --activate
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Offline — needs schema + prisma7.config.ts only, no DB connection.
RUN pnpm exec prisma generate
RUN pnpm build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
# Full node_modules (devDeps included): `prisma migrate deploy` at boot needs
# the prisma CLI. VPS-local build with no registry push — size tradeoff
# accepted deliberately; do NOT prune without moving migrate out of entrypoint.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma7.config.ts ./prisma7.config.ts
COPY entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh && chown -R app:app /app # +x here, not on host: Windows checkouts carry no exec bit.
USER app
EXPOSE 8080
# Terminus answers 503 while database/redis is down → unhealthy by design.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/api/v1/health || exit 1
ENTRYPOINT ["./entrypoint.sh"]
