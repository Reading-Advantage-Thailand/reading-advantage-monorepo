#!/usr/bin/env bash
# P8 types job body (test-strategy.md 8c.7). Usage: types-job8.sh <tree> <workspace>
# Each segment of the check-types script of the workspace runs as its own command under timeout 600.
# It prints SEG_<i>_CMD=, SEG_<i>_EXIT=, SEG_<i>_DIAGNOSTICS=, DIAGNOSTICS=, and TSC_VERSION=.
TREE="$1"
WORKSPACE="$2"
PNPM="corepack pnpm@11.8.0"
cd "$TREE/$WORKSPACE" || exit 97
export CI=1
mapfile -t SEGS < <(node -e 'const s=require("./package.json").scripts["check-types"]; for (const p of s.split(" && ")) console.log(p.trim());')
TOTAL=0
RC=0
i=0
for seg in "${SEGS[@]}"; do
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
  i=$((i + 1))
done
echo "DIAGNOSTICS=$TOTAL"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
exit "$RC"
