#!/usr/bin/env bash
# P7.1-types job body (test-strategy.md 7c.6, rules R13 and R16). Usage: types-accounts.sh <tree>
# The two segments of the check-types script of apps/accounts run as separate commands, each under timeout 600.
TREE="$1"
cd "$TREE/apps/accounts" || exit 97
export CI=1
PNPM="corepack pnpm@11.8.0"
rm -rf .next tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
if [ -f next-env.d.ts ]; then echo "GENERATED_TYPES_PRESENT=1"; else echo "GENERATED_TYPES_PRESENT=0"; fi
echo "CHECK_TYPES_SCRIPT=$(node -p "require('./package.json').scripts['check-types']")"
TOTAL=0
RC=0
i=0
for seg in "tsc --noEmit" "tsc --noEmit -p tsconfig.test.json"; do
  i=$((i + 1))
  OUT="$(timeout 600 $PNPM exec $seg 2>&1)"
  SRC=$?
  printf '%s\n' "$OUT"
  D=$(printf '%s\n' "$OUT" | grep -c 'error TS')
  echo "SEG_${i}_CMD=$seg"
  echo "SEG_${i}_EXIT=$SRC"
  echo "SEG_${i}_DIAGNOSTICS=$D"
  TOTAL=$((TOTAL + D))
  if [ "$SRC" -ne 0 ]; then RC=1; fi
  printf '%s\n' "$OUT" | grep 'error TS' | sed 's/^/ERROR_LINE=/'
done
echo "DIAGNOSTICS=$TOTAL"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
exit "$RC"
