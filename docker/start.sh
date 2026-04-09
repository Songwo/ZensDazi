#!/bin/sh
set -eu

echo "[start] applying Prisma migrations"
npx prisma migrate deploy

echo "[start] seeding built-in articles"
npm run db:seed

echo "[start] starting Next.js on 0.0.0.0:${PORT:-3000}"
exec npm run start -- -H 0.0.0.0 -p "${PORT:-3000}"
