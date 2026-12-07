#!/usr/bin/env bash
# P8 tests job body (test-strategy.md 8c.7). Usage: tests-job8.sh <tree> <workspace> <json report path> <cap seconds>
# It runs vitest from the row workspace and prints TESTS_EXIT=, plus the labeled summary and FAIL lines derived from the
# JSON report of the same run.
TREE="$1"
WORKSPACE="$2"
JSON="$3"
CAP="$4"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$TREE/$WORKSPACE" || exit 97
export CI=1
mkdir -p "$(dirname "$JSON")"
timeout "$CAP" corepack pnpm@11.8.0 exec vitest run --maxWorkers=1 --reporter=json "--outputFile.json=$JSON" > /tmp/p8-vitest.out 2>&1
RC=$?
head -n 60 /tmp/p8-vitest.out
echo "VITEST_OUTPUT_LINES=$(wc -l < /tmp/p8-vitest.out)"
tail -n 20 /tmp/p8-vitest.out
rm -f /tmp/p8-vitest.out
if [ -f "$JSON" ]; then node "$HERE/tests-summary.js" "$JSON" "$WORKSPACE"; fi
echo "TESTS_EXIT=$RC"
exit "$RC"
