#!/usr/bin/env bash
set -u
S=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts
L=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/raw-logs
R=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
bash "$S/gate.sh" P9.3-sales-advantage-test-ctl "$L/P9.3-sales-advantage-test-ctl.log" "$R" "bash $S/test-gate.sh $R sales-advantage none"
python3 "$S/test-keys.py" "$L/P9.3-sales-advantage-test-ctl.log" /tmp/sales-keys.txt >/dev/null
python3 - <<'PY'
import json
keys=[l.strip() for l in open('/tmp/sales-keys.txt') if l.strip()]
json.dump(sorted(set(keys)), open('/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts/baselines/sales-advantage.json','w'), indent=1)
print('keys', len(set(keys)))
PY
