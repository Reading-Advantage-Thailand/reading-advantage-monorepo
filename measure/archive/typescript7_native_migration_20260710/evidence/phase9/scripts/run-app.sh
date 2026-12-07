#!/usr/bin/env bash
# Runs the P9.3 gate sequence of one app in the 9c.5 order. Usage: run-app.sh <app>
set -u
APP="$1"
S=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts
L=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/raw-logs
C=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9
BASE="none"
if [ -f "$S/baselines/$APP.json" ]; then BASE="$S/baselines/$APP.json"; fi
types() { bash "$S/gate.sh" "${APP}-types" "$L/${APP}-types.log" "$C" "bash $S/types-gate.sh $C $APP"; }
tests() { bash "$S/gate.sh" "${APP}-test" "$L/${APP}-test.log" "$C" "bash $S/test-gate.sh $C $APP $BASE"; }
build() { bash "$S/gate.sh" "${APP}-build" "$L/${APP}-build.log" "$C" "bash $S/build-gate.sh $C $APP $1"; }
case "$APP" in
  storytime|www-reading-advantage) build 1200; types; tests ;;
  marketing) types; tests; build 900 ;;
  activity-vinext-fixture) types; build 900 ;;
  primary-advantage) bash "$S/gate.sh" "P9.3-primary-types" "$L/P9.3-primary-types.log" "$C" "bash $S/primary-types.sh $C" ;;
  reading-advantage) build 1500; types; tests ;;
  *) types; tests; build 1200 ;;
esac
echo "APP_DONE=$APP"
