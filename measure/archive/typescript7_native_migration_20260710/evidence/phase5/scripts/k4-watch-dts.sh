#!/usr/bin/env bash
# Watch declaration probe (F3). Runs under heavy-run.sh at p2 on the candidate tree.
# Usage: k4-watch-dts.sh <candidate dir> <log path>
# For packages/utils and packages/ui it removes dist/index.d.ts, starts the dev:dts script
# (tsc --emitDeclarationOnly --watch), waits 12 s, and stops it with a timeout. The log records
# whether the declaration file came back after the start.
CAND="$1"
LOG="$2"
PNPM="corepack pnpm@11.8.0"
TMP="$(mktemp)"
{
  echo "GATE=K4-watch-dts"
  echo "START_EPOCH=$(date +%s)"
  echo "HEAVY_RUN_ACTIVE=${HEAVY_RUN_ACTIVE:-}"
  echo "HEAVY_PRIORITY=${HEAVY_PRIORITY:-}"
  echo "NODE_VERSION=$(node --version | sed 's/^v//')"
  echo "TREE_DIR=$CAND"
} > "$TMP"
ALL=1
for P in utils ui; do
  cd "$CAND/packages/$P" || exit 97
  rm -f dist/index.d.ts
  ( timeout 25 $PNPM run dev:dts > "$TMP.$P" 2>&1 ) &
  sleep 12
  EMITTED=0
  [ -f dist/index.d.ts ] && EMITTED=1
  wait
  echo "WATCH_DTS_PACKAGE=$P FIRST_EMIT=$EMITTED"
  [ "$EMITTED" = "1" ] || ALL=0
  echo "--- $P output (tail)" >> "$TMP"
  tail -n 5 "$TMP.$P" >> "$TMP"
done >> "$TMP"
echo "WATCH_DTS_OK=$ALL" >> "$TMP"
echo "END_EPOCH=$(date +%s)" >> "$TMP"
mv "$TMP" "$LOG"
rm -f "$TMP".*
exit 0
