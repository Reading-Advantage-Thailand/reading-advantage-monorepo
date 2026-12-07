#!/usr/bin/env bash
# <n>-tests job body (test-strategy.md 7c.6). Usage: tests-job.sh <tree> <app dir under the tree> <json report path> <cap seconds>
TREE="$1"
APP="$2"
JSON="$3"
CAP="$4"
cd "$TREE/$APP" || exit 97
export CI=1
mkdir -p "$(dirname "$JSON")"
timeout "$CAP" corepack pnpm@11.8.0 exec vitest run --maxWorkers=1 --reporter=default --reporter=json "--outputFile.json=$JSON" 2>&1 | grep -v "^Progress"
RC=${PIPESTATUS[0]}
echo "TESTS_EXIT=$RC"
exit "$RC"
