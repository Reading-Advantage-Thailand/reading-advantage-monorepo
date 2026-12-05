#!/bin/bash
# Night-cutover local load (adapted from /home/daniebo/review-p48/p55/tools/local-load.sh).
# Deltas: DUMP_GZ, PG_CONTAINER, PGUSER, and LEGACY_DB come from the
# environment with night defaults; every stage exit is checked explicitly.
set -uo pipefail

DUMP_GZ="${DUMP_GZ:?set DUMP_GZ to the night export .gz}"
PG_CONTAINER="${PG_CONTAINER:-cutover-pg}"
PGUSER="${PGUSER:-postgres}"
LEGACY_DB="${LEGACY_DB:-reading_advantage_legacy_local}"

zcat "$DUMP_GZ" \
  | grep -vE '^(GRANT|REVOKE|ALTER DEFAULT PRIVILEGES) ' \
  | docker exec -i "$PG_CONTAINER" psql -X -U "$PGUSER" -d "$LEGACY_DB" -q -v ON_ERROR_STOP=1 2>&1 \
  | grep -v Emulate | tail -3
statuses=("${PIPESTATUS[@]}")
# [0]=zcat must read the dump; [1] and [3] are filters that may match
# nothing (exit 1 is fine); [2]=psql must load it; [4]=tail always passes.
test "${statuses[0]}" -eq 0 || { echo "LOAD_FAIL: cannot read $DUMP_GZ"; exit 1; }
test "${statuses[2]}" -eq 0 || { echo "LOAD_FAIL: psql load into $LEGACY_DB failed"; exit 1; }
echo "LOAD_OK rows follow the dump count file"
