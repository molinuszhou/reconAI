#!/usr/bin/env bash
set -euo pipefail

echo "[Recon AI] Starting web container (storage=${AWS_S3_BUCKET:+aws_s3}${AWS_S3_BUCKET:-local_disk})..."

if [ -n "${DATABASE_URL:-}" ] && [ "${SKIP_DB_MIGRATE:-false}" != "true" ]; then
  echo "[Recon AI] Running Drizzle database migrations..."
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    if pnpm exec drizzle-kit migrate; then
      echo "[Recon AI] Database migrations applied successfully."
      break
    fi
    echo "[Recon AI] Waiting for MySQL (attempt ${attempt}/10)..."
    sleep 4
  done
fi

exec "$@"
