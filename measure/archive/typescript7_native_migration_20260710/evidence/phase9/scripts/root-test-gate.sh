#!/usr/bin/env bash
# Root vitest gate for the C1 and C2 checks (test-strategy.md 9c.6 and 9c.7). Usage: root-test-gate.sh <tree> <test file>
TREE="$1"; TESTFILE="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$TREE" || exit 97
JSON="$(mktemp)"
CI=1 timeout 900 corepack pnpm@11.8.0 exec vitest run "$TESTFILE" --maxWorkers=1 --reporter=json --outputFile.json="$JSON"
RC=$?
node "$HERE/root-test-parse.mjs" "$JSON" "$TREE"
echo "TESTS_EXIT=$RC"
rm -f "$JSON"
exit "$RC"
