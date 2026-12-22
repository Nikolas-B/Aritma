#!/bin/sh
set -e

mkdir -p /data/uploads

echo "Running Prisma database migrations..."
npx prisma migrate deploy

# Seed initial teacher/demo workspace only if SEED_ON_EMPTY=true and DB has 0 users
if [ "$SEED_ON_EMPTY" = "true" ]; then
  node -e '
    const { PrismaClient } = require("@prisma/client");
    const p = new PrismaClient();
    p.user.count().then((c) => {
      if (c === 0) process.exit(42);
      process.exit(0);
    }).catch(() => process.exit(0));
  ' || npx tsx prisma/seed.ts
fi

echo "Starting Aritma on port ${PORT:-3000}..."
exec npx next start -H 0.0.0.0 -p "${PORT:-3000}"
