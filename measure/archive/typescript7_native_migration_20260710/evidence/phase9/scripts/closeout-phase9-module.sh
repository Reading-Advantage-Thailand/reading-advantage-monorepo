#!/usr/bin/env bash
# Phase 9 closeout step 5: the full Phase 9 module (test-strategy.md 9c.8).
cd /home/daniebo/Desktop/rama-worktrees/ts7-phase5 || exit 97
export COLUMNS=4000
PYTHONDONTWRITEBYTECODE=1 \
P9_PHASE_BASE=99b8e6b73a40e06bd4b0e1ba3946784923d666bc \
P9_CODE_BASE=d01ba7227ae69fee6b690dfc4a967c04c52f53b7 \
P9_ROLE_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5 \
P9_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9 \
P9_P5_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate \
P9_P6_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6 \
P9_P7_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7 \
P9_CTRL8_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-control-p8 \
P9_CAND8_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8 \
P9_PROBE_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe \
P9_GREEN_COMMITS="3ca79be3f 104a452e3 a2f626837 73967acb6 08e89fbce f63083bf6 b6c82844f 25748c26b 46f03c5d7 4b4b19c42 8f3a28373 711e6f39f f4387d5ef 65d36dc50 0909098ea 829c95dc1 186d4f2e8 626932235 c2df8967f 59c6183c0 3fe54abde 4487b6b9a c7f414a5d ba78e9006 893fee25e a2eb0934d df94c4cd5 fc6109de6 61ab610ba b9b831764 d223aff30 6fb26ff90 b6b2294b5 d479222fb c95d340fb db8f9277e 36f20c5fe 95f45eeeb" \
python3 /home/daniebo/Desktop/rama-worktrees/ts7-phase5/measure/tracks/typescript7_native_migration_20260710/evidence/phase9/scripts/run-closeout-module.py unittest
