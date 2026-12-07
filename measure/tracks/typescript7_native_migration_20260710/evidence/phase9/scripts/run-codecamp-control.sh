#!/usr/bin/env bash
set -u
S=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts
L=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/raw-logs
R=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
bash "$S/gate.sh" P9.3-codecamp-advantage-test-ctl "$L/P9.3-codecamp-advantage-test-ctl.log" "$R" "bash $S/test-gate.sh $R codecamp-advantage none"
python3 "$S/test-keys.py" "$L/P9.3-codecamp-advantage-test-ctl.log" /tmp/codecamp-keys.txt >/dev/null
python3 - <<'PY'
import json
keys=[l.strip() for l in open('/tmp/codecamp-keys.txt') if l.strip()]
json.dump(sorted(set(keys)), open('baselines/codecamp-advantage.json','w'), indent=1)
print('keys', len(set(keys)))
PY
