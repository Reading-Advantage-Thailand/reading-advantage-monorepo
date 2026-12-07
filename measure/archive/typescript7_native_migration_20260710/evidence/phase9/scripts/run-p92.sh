#!/usr/bin/env bash
set -u
S=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts
L=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/raw-logs
C=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9
X=/home/daniebo/Desktop/rama-worktrees/ts7-control-p8
bash "$S/gate.sh" P9.2-C1-ctl "$L/P9.2-C1-ctl.log" "$X" "bash $S/root-test-gate.sh $X packages/__tests__/mastery-engine-import-contract.test.ts"
bash "$S/gate.sh" P9.2-C1-cand "$L/P9.2-C1-cand.log" "$C" "bash $S/root-test-gate.sh $C packages/__tests__/mastery-engine-import-contract.test.ts"
bash "$S/gate.sh" P9.2-C2-ctl "$L/P9.2-C2-ctl.log" "$X" "bash $S/root-test-gate.sh $X tests/security-upgrade-version-guard.test.ts"
bash "$S/gate.sh" P9.2-C2-cand "$L/P9.2-C2-cand.log" "$C" "bash $S/root-test-gate.sh $C tests/security-upgrade-version-guard.test.ts"
bash "$S/gate.sh" P9.2-primary "$L/P9.2-primary.log" "$C" "bash $S/primary-decl.sh $C"
echo P92_DONE
