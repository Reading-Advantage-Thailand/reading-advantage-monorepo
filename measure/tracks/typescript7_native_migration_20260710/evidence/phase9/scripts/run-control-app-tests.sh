#!/usr/bin/env bash
set -u
S=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts
L=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/raw-logs
R=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
for APP in science-advantage storytime www-reading-advantage; do
  bash "$S/gate.sh" "P9.3-${APP}-test-ctl" "$L/P9.3-${APP}-test-ctl.log" "$R" "bash $S/test-gate.sh $R $APP none"
  python3 "$S/log-keys.py" "$L/P9.3-${APP}-test-ctl.log" "$S/baselines/${APP}.json"
done
echo CONTROL_APP_TESTS_DONE
