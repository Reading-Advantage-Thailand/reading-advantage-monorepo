#!/bin/bash
# Night-cutover local pg_dump of the transformed target
# (adapted from /home/daniebo/review-p48/p55/tools/dump-local.sh).
# Deltas: PG_CONTAINER, PGUSER, TARGET_DB, and OUT come from the environment;
# records a sha256 beside the dump.
set -uo pipefail

PG_CONTAINER="${PG_CONTAINER:-cutover-pg}"
PGUSER="${PGUSER:-postgres}"
TARGET_DB="${TARGET_DB:-reading_advantage_v2}"
OUT="${OUT:-target-v2.dump}"

docker exec "$PG_CONTAINER" pg_dump -U "$PGUSER" -Fc --no-owner --no-privileges -d "$TARGET_DB" > "$OUT"
sha256sum "$OUT" | tee "$OUT.sha256"
echo "DUMP_OK bytes=$(stat -c %s "$OUT")"
