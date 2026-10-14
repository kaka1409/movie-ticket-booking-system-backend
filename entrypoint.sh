#!/bin/sh
# Prod entrypoint: apply pending migrations, then start the API.
# Single-replica VPS deploy — no leader election needed. `migrate deploy` is a
# no-op when _prisma_migrations is already up to date (e.g. after pg_restore).
set -e
echo "[entrypoint] prisma migrate deploy..."
./node_modules/.bin/prisma migrate deploy
echo "[entrypoint] starting api (node dist/main)..."
exec node dist/main
