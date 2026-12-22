#!/bin/sh
set -e

export DATABASE_URL="${DATABASE_URL:-file:/data/aritma.db}"
export STORAGE_ROOT="${STORAGE_ROOT:-/data/uploads}"

mkdir -p /data /data/uploads

echo "Running Prisma database migrations on ${DATABASE_URL}..."
npx prisma migrate deploy

if [ "${SEED_ON_EMPTY:-true}" = "true" ]; then
  USER_COUNT=$(node -e '
    const { PrismaClient } = require("@prisma/client");
    const p = new PrismaClient();
    p.user.count().then((c) => { console.log(c); process.exit(0); }).catch(() => { console.log(0); process.exit(0); });
  ')
  if [ "$USER_COUNT" = "0" ]; then
    echo "Database is empty — seeding initial Aritma data..."
    npx tsx prisma/seed.ts || echo "Warning: seed script exited non-zero, continuing startup"
  fi
fi

echo "Starting Aritma on 0.0.0.0:${PORT:-3000}..."
exec npx next start -H 0.0.0.0 -p "${PORT:-3000}"
