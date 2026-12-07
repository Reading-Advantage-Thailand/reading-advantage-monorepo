#!/usr/bin/env bash
# P8.4 C3 carry probe (test-strategy.md 8c.6). Usage: carry-c3.sh <tree>
# It runs the two builds of the CI analyzer step without turbo, then the analyzer check, and prints both exits.
TREE="$1"
PNPM="corepack pnpm@11.8.0"
cd "$TREE" || exit 97
OUT="$(timeout 1500 $PNPM --workspace-concurrency=1 --filter '@reading-advantage/backend...' --filter '@reading-advantage/knowledge-space-core...' run build 2>&1)"
BRC=$?
printf '%s\n' "$OUT" | tail -n 20
echo "BUILD_STEPS_EXIT=$BRC"
OUT2="$(timeout 1500 $PNPM architecture:check --skip-input-snapshot-pin --policy v2 2>&1)"
CRC=$?
printf '%s\n' "$OUT2" | head -n 40
echo "ARCH_CHECK_EXIT=$CRC"
RC=0
[ "$BRC" -ne 0 ] && RC=1
[ "$CRC" -ne 0 ] && RC=1
if [ "$RC" -ne 0 ]; then
  FIRST="$(printf '%s\n' "$OUT2" | grep -m1 -E 'error|Error|ERROR' || true)"
  [ -z "$FIRST" ] && FIRST="$(printf '%s\n' "$OUT" | grep -m1 -E 'error|Error|ERROR' || true)"
  echo "FAIL C3 :: ${FIRST:-no first line}"
fi
echo "TESTS_EXIT=$RC"
exit "$RC"
