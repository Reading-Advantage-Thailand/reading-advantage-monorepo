#!/usr/bin/env bash
set -u
S=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts
L=/home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/raw-logs
C=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9
R=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
bash "$S/gate.sh" P9.1-ci-contract "$L/P9.1-ci-contract.log" "$C" "python3 $S/ci-contract.py $C"
bash "$S/gate.sh" P9.1-install "$L/P9.1-install.log" "$C" "bash $S/install.sh $C"
bash "$S/gate.sh" P9.1-guard "$L/P9.1-guard.log" "$C" "CI=true bash $S/root-test-gate.sh $C tests/security-upgrade-version-guard.test.ts"
bash "$S/gate.sh" P9.1-importer "$L/P9.1-importer.log" "$C" "bash $S/root-test-gate.sh $C packages/__tests__/mastery-engine-import-contract.test.ts"
bash "$S/gate.sh" P9.1-importer-parity "$L/P9.1-importer-parity.log" "$C" "node $S/parity.mjs $R $C"
bash "$S/gate.sh" P9.1-primary-decl "$L/P9.1-primary-decl.log" "$C" "bash $S/primary-decl.sh $C"
echo P91_LIGHT_DONE
