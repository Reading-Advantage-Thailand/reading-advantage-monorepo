#!/usr/bin/env bash
# App type gate (test-strategy.md 9c.5, Q6). Usage: types-gate.sh <tree> <app>
TREE="$1"; APP="$2"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/apps/$APP" || exit 97
export CI=1
if [ -f next-env.d.ts ]; then echo "GENERATED_TYPES_PRESENT=1"; else echo "GENERATED_TYPES_PRESENT=0"; fi
SCRIPT="$(node -p "require('./package.json').scripts['check-types']")"
echo "CHECK_TYPES_SCRIPT=$SCRIPT"
OUT="$(mktemp)"
timeout 1700 $PNPM run check-types > "$OUT" 2>&1
RC=$?
cat "$OUT"
D=$(grep -c 'error TS' "$OUT")
echo "SEG_1_CMD=$SCRIPT"
echo "SEG_1_EXIT=$RC"
echo "DIAGNOSTICS=$D"
echo "TS2307_COUNT=$(grep -c 'error TS2307' "$OUT")"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
grep 'error TS' "$OUT" | sed 's/^/ERROR_LINE=/'
rm -f "$OUT"
exit "$RC"
