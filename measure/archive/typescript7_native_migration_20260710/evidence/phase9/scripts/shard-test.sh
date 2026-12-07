#!/usr/bin/env bash
# One P9.5 test shard (9c.7 split rule). Usage: shard-test.sh <tree> <tag> <turbo filter>...
TREE="$1"; TAG="$2"; shift 2
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../raw-logs/shards/$TAG.log"
cd "$TREE" || exit 97
export PATH="/tmp/p9bin:$PATH"
export CI=1 TURBO_CONCURRENCY=1
export VITEST_MAX_THREADS=1 VITEST_MAX_FORKS=1
FORCE_FLAG="--force"
if [ "${NO_FORCE:-0}" = "1" ]; then FORCE_FLAG=""; fi
ARGS=()
for f in "$@"; do ARGS+=(--filter "$f"); done
timeout 1500 corepack pnpm@11.8.0 turbo run test --continue $FORCE_FLAG "${ARGS[@]}" > "$OUT" 2>&1
RC=$?
grep -E "^(Tasks:|Failed:|Test Files|Tests  )" "$OUT" | tail -5
echo "SHARD=$TAG"
echo "SHARD_EXIT=$RC"
exit "$RC"
