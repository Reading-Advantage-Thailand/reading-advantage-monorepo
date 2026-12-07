#!/usr/bin/env bash
# <n>-types job body (test-strategy.md 7b.6). Usage: types-job.sh <package dir under the tree>.
# It runs check-types, prints TYPES_EXIT= and DIAGNOSTICS= (the count of `error TS` lines), and keeps every error line.
# The exit code is the check-types exit code.
cd "$1" || exit 97
export CI=1
OUT="$(timeout 600 corepack pnpm@11.8.0 run check-types 2>&1)"
RC=$?
printf '%s\n' "$OUT"
echo "TYPES_EXIT=$RC"
echo "DIAGNOSTICS=$(printf '%s\n' "$OUT" | grep -c 'error TS')"
printf '%s\n' "$OUT" | grep 'error TS' | sed 's/^/ERROR_LINE=/'
exit "$RC"
