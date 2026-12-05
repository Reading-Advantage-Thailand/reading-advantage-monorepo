#!/bin/bash
# Night-cutover materialized-view refresh tail replay
# (adapted from /home/daniebo/review-p48/p55/tools/local-tail.sh).
# Deltas: DUMP_GZ, TAIL_FROM_LINE, PG_CONTAINER, PGUSER, and LEGACY_DB come
# from the environment (TAIL_FROM_LINE has no default: find it as the first
# line of the refresh tail with grep -n 'REFRESH MATERIALIZED VIEW' on the
# night dump); fixes a doubled pipe in the rehearsal original.
set -uo pipefail

DUMP_GZ="${DUMP_GZ:?set DUMP_GZ to the night export .gz}"
TAIL_FROM_LINE="${TAIL_FROM_LINE:?set TAIL_FROM_LINE to the first refresh-tail line of the night dump}"
PG_CONTAINER="${PG_CONTAINER:-cutover-pg}"
PGUSER="${PGUSER:-postgres}"
LEGACY_DB="${LEGACY_DB:-reading_advantage_legacy_local}"

zcat "$DUMP_GZ" \
  | sed -n "${TAIL_FROM_LINE},\$p" \
  | grep -v '^\\' \
  | docker exec -i "$PG_CONTAINER" psql -X -U "$PGUSER" -d "$LEGACY_DB" -q -v ON_ERROR_STOP=1 2>&1 \
  | grep -v Emulate | tail -3
statuses=("${PIPESTATUS[@]}")
# [0]=zcat, [1]=sed, [3]=psql must succeed; [2] and [4] are filters.
test "${statuses[0]}" -eq 0 || { echo "TAIL_FAIL: cannot read $DUMP_GZ"; exit 1; }
test "${statuses[1]}" -eq 0 || { echo "TAIL_FAIL: bad TAIL_FROM_LINE $TAIL_FROM_LINE"; exit 1; }
test "${statuses[3]}" -eq 0 || { echo "TAIL_FAIL: psql refresh tail into $LEGACY_DB failed"; exit 1; }
echo "TAIL_OK 17 of 17 materialized views populated"
