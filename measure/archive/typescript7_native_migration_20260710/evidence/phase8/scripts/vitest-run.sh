#!/usr/bin/env bash
# P8 carried test gate body. Usage: vitest-run.sh <tree> <workspace|.> <json report> <cap> <test files...>
# It runs one vitest command from the workspace and prints TESTS_EXIT=.
TREE="$1"
WORKSPACE="$2"
JSON="$3"
CAP="$4"
shift 4
if [ "$WORKSPACE" = "." ]; then cd "$TREE" || exit 97; else cd "$TREE/$WORKSPACE" || exit 97; fi
export CI=1
mkdir -p "$(dirname "$JSON")"
timeout "$CAP" corepack pnpm@11.8.0 exec vitest run "$@" --maxWorkers=1 --reporter=json "--outputFile.json=$JSON" > /tmp/p8-vitest.out 2>&1
RC=$?
tail -n 20 /tmp/p8-vitest.out
rm -f /tmp/p8-vitest.out
if [ -f "$JSON" ]; then node "$(cd "$(dirname "$0")" && pwd)/carry-summary.js" "$JSON"; fi
echo "TESTS_EXIT=$RC"
exit "$RC"
