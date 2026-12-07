#!/usr/bin/env bash
# Shared cold-state prelude (test-strategy.md 8c.4, Q10). Usage: cold-state.sh <app dir>
# It removes .next and tsconfig.tsbuildinfo, counts what it removed, and prints COLD_REMOVED= and
# COLD_STATE=1 only after it proves both paths absent.
DIR="$1"
REMOVED=0
for p in "$DIR/.next" "$DIR/tsconfig.tsbuildinfo"; do
  if [ -e "$p" ]; then rm -rf "$p"; REMOVED=$((REMOVED + 1)); fi
done
echo "COLD_REMOVED=$REMOVED"
if [ ! -e "$DIR/.next" ] && [ ! -e "$DIR/tsconfig.tsbuildinfo" ]; then
  echo "COLD_STATE=1"
else
  echo "COLD_STATE=0"
fi
