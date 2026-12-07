#!/usr/bin/env bash
# Primary type gate in the aside form (test-strategy.md 9c.5 and 7c.12 rule). Usage: primary-types.sh <tree>
TREE="$1"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/apps/primary-advantage" || exit 97
export CI=1
rm -rf .next tsconfig.tsbuildinfo
if [ -f next-env.d.ts ]; then mv next-env.d.ts next-env.d.ts.p9bak; fi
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
if [ -f next-env.d.ts.p9bak ]; then mv next-env.d.ts.p9bak next-env.d.ts; fi
exit "$RC"
