#!/usr/bin/env bash
# P7.0-types job body (test-strategy.md 7c.5, P7.0). Usage: residual-types.sh <tree> <workspace dir under the tree>
# It removes .next and tsconfig.tsbuildinfo (cold state, rule R13), proves both are absent, runs the check-types script,
# and prints COLD_STATE=, TYPES_EXIT=, DIAGNOSTICS= (the count of `error TS` lines), TSC_VERSION=, and every error line.
# The exit code is the check-types exit code.
TREE="$1"
WS="$2"
cd "$TREE/$WS" || exit 97
export CI=1
rm -rf .next tsconfig.tsbuildinfo
if [ ! -e .next ] && [ ! -e tsconfig.tsbuildinfo ]; then echo "COLD_STATE=1"; else echo "COLD_STATE=0"; fi
OUT="$(timeout 600 corepack pnpm@11.8.0 run check-types 2>&1)"
RC=$?
printf '%s\n' "$OUT"
echo "TYPES_EXIT=$RC"
echo "DIAGNOSTICS=$(printf '%s\n' "$OUT" | grep -c 'error TS')"
echo "TSC_VERSION=$(corepack pnpm@11.8.0 exec tsc --version 2>&1 | tail -1)"
printf '%s\n' "$OUT" | grep 'error TS' | sed 's/^/ERROR_LINE=/'
exit "$RC"
