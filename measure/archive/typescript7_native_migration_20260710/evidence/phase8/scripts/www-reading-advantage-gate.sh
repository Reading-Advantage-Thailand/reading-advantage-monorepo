#!/usr/bin/env bash
# P8 apps/www-reading-advantage app gate (test-strategy.md 8c.7, R16 and Q10). Usage: www-reading-advantage-gate.sh <tree> <build|types|seeded>
# The script calls the shared cold-state prelude as a simple command, then runs the build or the type job of the app.
TREE="$1"
MODE="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="apps/www-reading-advantage"
bash "$HERE/cold-state.sh" "$TREE/$APP"
if [ "$MODE" = "build" ]; then
  bash "$HERE/build-next8.sh" "$TREE" "apps/www-reading-advantage" 1200
  exit $?
fi
if [ "$MODE" = "types" ]; then
  if [ -f "$TREE/$APP/next-env.d.ts" ]; then echo "GENERATED_TYPES_PRESENT=1"; else echo "GENERATED_TYPES_PRESENT=0"; fi
  bash "$HERE/types-job8.sh" "$TREE" "$APP"
  exit $?
fi
if [ "$MODE" = "seeded" ]; then
  TS="$TREE/$APP/next-env.d.ts"
  if [ -f "$TS" ]; then mv "$TS" "$TS.p8bak"; fi
  bash "$HERE/types-job8.sh" "$TREE" "$APP"
  RC=$?
  if [ -f "$TS.p8bak" ]; then mv "$TS.p8bak" "$TS"; fi
  exit $RC
fi
echo "MODE_UNKNOWN=$MODE"
exit 2
