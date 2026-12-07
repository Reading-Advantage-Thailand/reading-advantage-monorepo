#!/usr/bin/env bash
# P7 types job body (test-strategy.md 7c.6, rules R13 and R16). Usage: types-app.sh <tree> <app folder name> [seeded]
# The check-types script of the app is one segment (`tsc --noEmit`). With `seeded`, the job moves the generated next-env.d.ts
# aside first, to show the order rule: without the generated types the run reports TS2307 (an asset import) and exits non-zero.
TREE="$1"
APP="$2"
MODE="$3"
cd "$TREE/apps/$APP" || exit 97
export CI=1
PNPM="corepack pnpm@11.8.0"
rm -rf .next tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
if [ "$MODE" = "seeded" ] && [ -f next-env.d.ts ]; then mv next-env.d.ts next-env.d.ts.p7bak; echo "SEEDED=1"; else echo "SEEDED=0"; fi
if [ -f next-env.d.ts ]; then echo "GENERATED_TYPES_PRESENT=1"; else echo "GENERATED_TYPES_PRESENT=0"; fi
echo "CHECK_TYPES_SCRIPT=$(node -p "require('./package.json').scripts['check-types']")"
OUT="$(timeout 600 $PNPM exec tsc --noEmit 2>&1)"
RC=$?
printf '%s\n' "$OUT"
D=$(printf '%s\n' "$OUT" | grep -c 'error TS')
echo "SEG_1_CMD=tsc --noEmit"
echo "SEG_1_EXIT=$RC"
echo "SEG_1_DIAGNOSTICS=$D"
echo "TS2307_COUNT=$(printf '%s\n' "$OUT" | grep -c 'error TS2307')"
echo "DIAGNOSTICS=$D"
echo "TSC_VERSION=$($PNPM exec tsc --version 2>&1 | tail -1)"
printf '%s\n' "$OUT" | grep 'error TS' | sed 's/^/ERROR_LINE=/'
if [ -f next-env.d.ts.p7bak ]; then mv next-env.d.ts.p7bak next-env.d.ts; fi
exit "$RC"
